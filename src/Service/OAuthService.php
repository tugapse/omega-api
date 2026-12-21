<?php

namespace App\Service;

use App\Entity\ApiToken;
use App\Entity\OAuthClient;
use App\Entity\OAuthCode;
use App\Entity\User;
use App\Repository\OAuthClientRepository;
use App\Repository\OAuthCodeRepository;
use App\Security\TokenScopes;
use App\Util\Timestamp;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

/** OAuth 2.1 + PKCE (S256) authorization server logic for MCP clients. */
class OAuthService
{
    private const CODE_TTL_SECONDS = 120;
    private const DEFAULT_TOKEN_TTL_SECONDS = 90 * 86400; // 90 days
    private const STALE_CLIENT_TTL_SECONDS = 30 * 86400; // 30 days
    private const MAX_REDIRECT_URIS = 10;
    private const MAX_REDIRECT_URI_LENGTH = 500;

    public function __construct(
        private readonly OAuthClientRepository $clients,
        private readonly OAuthCodeRepository $codes,
        private readonly ApiTokenService $tokens,
        private readonly EntityManagerInterface $em,
    ) {
    }

    /**
     * Dynamically registers a public OAuth 2.1 client (RFC 7591).
     *
     * @param string[] $redirectUris
     */
    public function registerClient(string $clientName, array $redirectUris): OAuthClient
    {
        if ($redirectUris === [] || count($redirectUris) > self::MAX_REDIRECT_URIS) {
            throw new BadRequestHttpException('Between 1 and '.self::MAX_REDIRECT_URIS.' redirect_uris are required.');
        }
        foreach ($redirectUris as $uri) {
            if (!$this->isAllowedRedirectUri($uri)) {
                throw new BadRequestHttpException("Invalid redirect_uri: $uri");
            }
        }

        $this->purgeStaleRecords();

        $clientId = 'omg_client_'.bin2hex(random_bytes(12));
        $client = new OAuthClient($clientId, $clientName, $redirectUris);
        $this->em->persist($client);
        $this->em->flush();

        return $client;
    }

    public function findClient(string $clientId): ?OAuthClient
    {
        return $this->clients->findByClientId($clientId);
    }

    /**
     * Issues a short-lived single-use authorization code after user approval.
     *
     * @param string[]      $scopes
     * @param string[]|null $projectIds
     */
    public function createAuthorizationCode(
        User $user,
        string $clientId,
        string $redirectUri,
        string $codeChallenge,
        string $codeChallengeMethod,
        array $scopes,
        ?array $projectIds = null,
    ): string {
        if ($codeChallengeMethod !== 'S256') {
            throw new BadRequestHttpException('Only PKCE code_challenge_method=S256 is supported.');
        }
        if (strlen($codeChallenge) < 43 || strlen($codeChallenge) > 128) {
            throw new BadRequestHttpException('Invalid code_challenge.');
        }

        $client = $this->clients->findByClientId($clientId);
        if ($client === null) {
            throw new BadRequestHttpException('Unknown client_id.');
        }
        if (!$client->hasRedirectUri($redirectUri)) {
            throw new BadRequestHttpException('redirect_uri does not match registered client.');
        }

        $this->tokens->assertOwnedProjects($user, $projectIds);

        $normalizedScopes = $scopes !== [] ? $scopes : TokenScopes::DEFAULT;
        $plaintextCode = bin2hex(random_bytes(32));
        $code = new OAuthCode(
            hash('sha256', $plaintextCode),
            $clientId,
            $user,
            $redirectUri,
            $codeChallenge,
            $normalizedScopes,
            $projectIds,
            Timestamp::afterSeconds(self::CODE_TTL_SECONDS),
        );
        $this->em->persist($code);
        $this->em->flush();

        return $plaintextCode;
    }

    /**
     * Exchanges an authorization code + PKCE code_verifier for an API access token.
     *
     * @return array{access_token: string, token_type: string, scope: string, expires_in: int}
     */
    public function exchangeCode(
        string $plaintextCode,
        string $clientId,
        string $redirectUri,
        string $codeVerifier,
    ): array {
        return $this->em->wrapInTransaction(function () use ($plaintextCode, $clientId, $redirectUri, $codeVerifier): array {
            $codeHash = hash('sha256', $plaintextCode);
            $code = $this->codes->findByCodeHash($codeHash);
            if ($code === null || $code->isUsed() || $code->isExpired()) {
                throw new BadRequestHttpException('Invalid or expired authorization code.');
            }
            if ($code->getClientId() !== $clientId || $code->getRedirectUri() !== $redirectUri) {
                throw new BadRequestHttpException('Authorization code binding mismatch.');
            }
            if (!$this->verifyPkceS256($codeVerifier, $code->getCodeChallenge())) {
                throw new BadRequestHttpException('PKCE code_verifier verification failed.');
            }

            // Atomic single-use consumption prevents concurrent replay of the same code.
            $affected = $this->em->getConnection()->executeStatement(
                'UPDATE OAuthCodes SET UsedAt = :now WHERE CodeHash = :hash AND UsedAt IS NULL',
                ['now' => Timestamp::now(), 'hash' => $codeHash],
            );
            if ($affected !== 1) {
                throw new BadRequestHttpException('Invalid or expired authorization code.');
            }
            $this->em->refresh($code);

            $client = $this->clients->findByClientId($clientId);
            $tokenName = $client !== null ? $client->getClientName() : 'MCP Client';

            $issued = $this->tokens->create(
                user: $code->getUser(),
                name: mb_substr($tokenName, 0, 100),
                scopes: $code->getScopes(),
                projectIds: $code->getProjectIds(),
                expiresInSeconds: self::DEFAULT_TOKEN_TTL_SECONDS,
                source: ApiToken::SOURCE_OAUTH,
                clientId: $clientId,
            );

            return [
                'access_token' => $issued['plaintext'],
                'token_type' => 'Bearer',
                'scope' => implode(' ', $code->getScopes()),
                'expires_in' => self::DEFAULT_TOKEN_TTL_SECONDS,
            ];
        });
    }

    public function purgeStaleRecords(): void
    {
        $this->codes->deleteExpired(Timestamp::now());
        $this->clients->deleteInactiveOlderThan(Timestamp::afterSeconds(-self::STALE_CLIENT_TTL_SECONDS));
    }

    public function verifyPkceS256(string $verifier, string $challenge): bool
    {
        if (strlen($verifier) < 43 || strlen($verifier) > 128) {
            return false;
        }
        $computed = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');

        return hash_equals($challenge, $computed);
    }

    private function isAllowedRedirectUri(string $uri): bool
    {
        if (strlen($uri) > self::MAX_REDIRECT_URI_LENGTH || preg_match('/[\x00-\x20\x7F]/', $uri) || str_contains($uri, '#')) {
            return false;
        }
        $parts = parse_url($uri);
        if (!is_array($parts) || !isset($parts['scheme'], $parts['host'])) {
            return false;
        }
        if (isset($parts['user']) || isset($parts['pass']) || isset($parts['fragment'])) {
            return false;
        }
        $scheme = strtolower($parts['scheme']);
        $host = strtolower($parts['host']);

        if ($scheme === 'https') {
            return true;
        }

        return $scheme === 'http' && in_array($host, ['localhost', '127.0.0.1', '[::1]'], true);
    }
}
