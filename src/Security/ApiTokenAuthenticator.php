<?php

namespace App\Security;

use App\Http\Json;
use App\Service\ApiTokenService;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Exception\AuthenticationException;
use Symfony\Component\Security\Core\Exception\CustomUserMessageAuthenticationException;
use Symfony\Component\Security\Http\Authenticator\AbstractAuthenticator;
use Symfony\Component\Security\Http\Authenticator\Passport\Badge\UserBadge;
use Symfony\Component\Security\Http\Authenticator\Passport\Passport;
use Symfony\Component\Security\Http\Authenticator\Passport\SelfValidatingPassport;

/**
 * Authenticates Bearer tokens prefixed with "omg_pat_" (PATs and OAuth access tokens).
 * Non-PAT Bearer tokens fall through to LexikJWTAuthenticationBundle.
 */
final class ApiTokenAuthenticator extends AbstractAuthenticator
{
    public const REQUEST_ATTRIBUTE = '_omega_api_token';

    public function __construct(
        private readonly ApiTokenService $tokens,
    ) {
    }

    public function supports(Request $request): ?bool
    {
        return $this->extractToken($request) !== null;
    }

    public function authenticate(Request $request): Passport
    {
        $plaintext = $this->extractToken($request);
        if ($plaintext === null) {
            throw new CustomUserMessageAuthenticationException('Not authenticated');
        }

        $apiToken = $this->tokens->authenticate($plaintext);
        if ($apiToken === null) {
            throw new CustomUserMessageAuthenticationException('Invalid or expired token');
        }

        $request->attributes->set(self::REQUEST_ATTRIBUTE, $apiToken);
        $user = $apiToken->getUser();

        return new SelfValidatingPassport(new UserBadge($user->getUserIdentifier(), static fn () => $user));
    }

    public function onAuthenticationSuccess(Request $request, TokenInterface $token, string $firewallName): ?Response
    {
        return null;
    }

    public function onAuthenticationFailure(Request $request, AuthenticationException $exception): ?Response
    {
        $response = Json::response(['detail' => $exception->getMessageKey()], 401);
        $response->headers->set('WWW-Authenticate', 'Bearer');

        return $response;
    }

    private function extractToken(Request $request): ?string
    {
        $header = $request->headers->get('Authorization', '');
        if (!preg_match('/^Bearer\s+(\S+)$/i', $header, $matches)) {
            return null;
        }
        $value = $matches[1];

        return str_starts_with($value, ApiTokenService::TOKEN_PREFIX) ? $value : null;
    }
}
