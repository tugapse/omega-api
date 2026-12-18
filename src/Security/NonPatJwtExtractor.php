<?php

namespace App\Security;

use App\Service\ApiTokenService;
use Lexik\Bundle\JWTAuthenticationBundle\TokenExtractor\TokenExtractorInterface;
use Symfony\Component\DependencyInjection\Attribute\AsDecorator;
use Symfony\Component\HttpFoundation\Request;

/**
 * Prevents LexikJWTAuthenticationBundle from claiming Bearer tokens prefixed with "omg_pat_",
 * leaving them to ApiTokenAuthenticator.
 */
#[AsDecorator(decorates: 'lexik_jwt_authentication.extractor.chain_extractor')]
final class NonPatJwtExtractor implements TokenExtractorInterface
{
    public function __construct(
        private readonly TokenExtractorInterface $inner,
    ) {
    }

    public function extract(Request $request): string|false
    {
        $token = $this->inner->extract($request);
        if (is_string($token) && str_starts_with($token, ApiTokenService::TOKEN_PREFIX)) {
            return false;
        }

        return $token;
    }
}
