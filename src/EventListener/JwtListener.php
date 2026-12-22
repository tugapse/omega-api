<?php

namespace App\EventListener;

use App\Http\Json;
use App\Repository\UserRepository;
use Lexik\Bundle\JWTAuthenticationBundle\Event\AuthenticationFailureEvent;
use Lexik\Bundle\JWTAuthenticationBundle\Event\JWTDecodedEvent;
use Lexik\Bundle\JWTAuthenticationBundle\Events;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;

/**
 * Checks the token's issuer, audience and user tokenVersion, and gives
 * auth failures the API's {detail} error shape. The editor drops its token and
 * goes to the login page on any 401.
 */
final class JwtListener
{
    public function __construct(
        private readonly UserRepository $users,
        #[Autowire(env: 'JWT_ISSUER')] private readonly string $issuer,
        #[Autowire(env: 'JWT_AUDIENCE')] private readonly string $audience,
    ) {
    }

    #[AsEventListener(event: Events::JWT_DECODED)]
    public function onDecoded(JWTDecodedEvent $event): void
    {
        $payload = $event->getPayload();
        $audiences = (array) ($payload['aud'] ?? []);
        if (($payload['iss'] ?? null) !== $this->issuer || !in_array($this->audience, $audiences, true)) {
            $event->markAsInvalid();

            return;
        }

        $sub = $payload['sub'] ?? null;
        if (!is_string($sub) || $sub === '') {
            $event->markAsInvalid();

            return;
        }

        $user = $this->users->find($sub);
        if ($user === null || (int) ($payload['ver'] ?? 1) !== $user->getTokenVersion()) {
            $event->markAsInvalid();
        }
    }

    #[AsEventListener(event: Events::JWT_NOT_FOUND)]
    #[AsEventListener(event: Events::JWT_INVALID)]
    #[AsEventListener(event: Events::JWT_EXPIRED)]
    #[AsEventListener(event: Events::AUTHENTICATION_FAILURE)]
    public function onFailure(AuthenticationFailureEvent $event): void
    {
        $detail = match (true) {
            $event instanceof \Lexik\Bundle\JWTAuthenticationBundle\Event\JWTNotFoundEvent => 'Not authenticated',
            $event instanceof \Lexik\Bundle\JWTAuthenticationBundle\Event\JWTExpiredEvent => 'Token expired',
            default => 'Invalid token',
        };
        $response = Json::response(['detail' => $detail], 401);
        $response->headers->set('WWW-Authenticate', 'Bearer');
        $event->setResponse($response);
    }
}
