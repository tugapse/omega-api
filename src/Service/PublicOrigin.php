<?php

namespace App\Service;

use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\Request;

/** The scheme and host that clients reach the API on: OAUTH_PUBLIC_ORIGIN, or those of the request. */
final class PublicOrigin
{
    public function __construct(
        #[Autowire(env: 'default::OAUTH_PUBLIC_ORIGIN')] private readonly ?string $configured = null,
    ) {
    }

    public function of(Request $request): string
    {
        $configured = rtrim(trim((string) $this->configured), '/');

        return $configured !== '' ? $configured : $request->getSchemeAndHttpHost();
    }
}
