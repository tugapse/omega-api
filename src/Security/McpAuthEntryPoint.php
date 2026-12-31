<?php

namespace App\Security;

use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Security\Core\Exception\AuthenticationException;
use Symfony\Component\Security\Http\EntryPoint\AuthenticationEntryPointInterface;

/**
 * Returns RFC 9728 401 WWW-Authenticate Bearer challenge for unauthenticated /mcp requests
 * so OAuth 2.1 MCP clients automatically discover /.well-known/oauth-protected-resource.
 */
final class McpAuthEntryPoint implements AuthenticationEntryPointInterface
{
    public function start(Request $request, ?AuthenticationException $authException = null): Response
    {
        $origin = rtrim($request->getSchemeAndHttpHost(), '/');
        $metaUrl = $origin.'/.well-known/oauth-protected-resource';

        return new JsonResponse(
            [
                'error' => 'unauthorized',
                'error_description' => 'Valid Bearer token (OAuth 2.1 access token, omg_pat_ PAT, or JWT) required.',
            ],
            Response::HTTP_UNAUTHORIZED,
            ['WWW-Authenticate' => sprintf('Bearer resource_metadata="%s"', $metaUrl)],
        );
    }
}
