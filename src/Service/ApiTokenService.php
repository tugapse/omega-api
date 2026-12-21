<?php

namespace App\Service;

use App\Entity\ApiToken;
use App\Entity\User;
use App\Repository\ApiTokenRepository;
use App\Repository\ProjectRepository;
use App\Util\Timestamp;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

/** Manages Personal Access Tokens and OAuth access tokens. */
class ApiTokenService
{
    public const TOKEN_PREFIX = 'omg_pat_';

    public function __construct(
        private readonly ApiTokenRepository $tokens,
        private readonly ProjectRepository $projects,
        private readonly EntityManagerInterface $em,
    ) {
    }

    /**
     * Ensures every supplied project UUID belongs to the user.
     *
     * @param string[]|null $projectIds
     */
    public function assertOwnedProjects(User $user, ?array $projectIds): void
    {
        if ($projectIds === null) {
            return;
        }
        foreach ($projectIds as $projectId) {
            if ($this->projects->findOwned($projectId, $user->getId()) === null) {
                throw new BadRequestHttpException('One or more projectIds do not belong to the user.');
            }
        }
    }

    /**
     * Issues a new token and returns both the entity and the plaintext secret (shown once).
     *
     * @param string[]      $scopes
     * @param string[]|null $projectIds
     * @return array{token: ApiToken, plaintext: string}
     */
    public function create(
        User $user,
        string $name,
        array $scopes,
        ?array $projectIds = null,
        ?int $expiresInSeconds = null,
        string $source = ApiToken::SOURCE_MANUAL,
        ?string $clientId = null,
    ): array {
        $this->assertOwnedProjects($user, $projectIds);

        $idPart = bin2hex(random_bytes(4));
        $secretPart = bin2hex(random_bytes(32));
        $plaintext = self::TOKEN_PREFIX.$idPart.'_'.$secretPart;
        $prefix = self::TOKEN_PREFIX.$idPart;
        $hash = hash('sha256', $plaintext);
        $expiresAt = $expiresInSeconds !== null ? Timestamp::afterSeconds($expiresInSeconds) : null;

        $token = new ApiToken($user, $name, $source, $prefix, $hash, $scopes, $projectIds, $expiresAt, $clientId);
        $this->em->persist($token);
        $this->em->flush();

        return ['token' => $token, 'plaintext' => $plaintext];
    }

    /** @return ApiToken[] */
    public function listFor(User $user): array
    {
        return $this->tokens->findActiveForUser($user);
    }

    public function revoke(User $user, string $tokenId): bool
    {
        $token = $this->tokens->findOwned($user, $tokenId);
        if ($token === null) {
            return false;
        }
        $token->revoke();
        $this->em->flush();

        return true;
    }

    public function authenticate(string $plaintext): ?ApiToken
    {
        $token = $this->tokens->findByHash(hash('sha256', $plaintext));
        if ($token === null || $token->isRevoked() || $token->isExpired()) {
            return null;
        }
        $token->markUsed();
        $this->em->flush();

        return $token;
    }
}
