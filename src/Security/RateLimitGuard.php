<?php

namespace App\Security;

use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactory;

/**
 * Enforces sliding-window rate limits on public authentication and OAuth endpoints.
 */
final class RateLimitGuard
{
    public function __construct(
        #[Autowire(service: 'limiter.auth_login_ip')] private readonly RateLimiterFactory $loginByIp,
        #[Autowire(service: 'limiter.auth_login_user')] private readonly RateLimiterFactory $loginByUser,
        #[Autowire(service: 'limiter.auth_register_ip')] private readonly RateLimiterFactory $registerByIp,
        #[Autowire(service: 'limiter.oauth_register_ip')] private readonly RateLimiterFactory $oauthRegisterByIp,
        #[Autowire(service: 'limiter.oauth_token_ip')] private readonly RateLimiterFactory $oauthTokenByIp,
    ) {
    }

    public function consumeLogin(Request $request, string $username): void
    {
        $ip = $this->clientIp($request);
        $this->consume($this->loginByIp, $ip);
        $this->consume($this->loginByUser, strtolower($username).'|'.$ip);
    }

    public function consumeRegister(Request $request): void
    {
        $this->consume($this->registerByIp, $this->clientIp($request));
    }

    public function consumeOAuthRegister(Request $request): void
    {
        $this->consume($this->oauthRegisterByIp, $this->clientIp($request));
    }

    public function consumeOAuthToken(Request $request): void
    {
        $this->consume($this->oauthTokenByIp, $this->clientIp($request));
    }

    private function consume(RateLimiterFactory $factory, string $key): void
    {
        $limit = $factory->create($key)->consume(1);
        if (!$limit->isAccepted()) {
            $retryAfter = max(1, $limit->getRetryAfter()->getTimestamp() - time());
            throw new TooManyRequestsHttpException($retryAfter, 'Too many requests. Please try again later.');
        }
    }

    private function clientIp(Request $request): string
    {
        return $request->getClientIp() ?: 'unknown';
    }
}
