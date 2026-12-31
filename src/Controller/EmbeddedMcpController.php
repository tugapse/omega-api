<?php

namespace App\Controller;

use App\Security\TokenScopes;
use Mcp\Server\Transport\Http\Middleware\CorsMiddleware;
use Mcp\Server\Transport\Http\Middleware\DnsRebindingProtectionMiddleware;
use Mcp\Server\Transport\StreamableHttpTransport;
use Nyholm\Psr7\Factory\Psr17Factory;
use Omega\Mcp\Mcp\McpServerFactory;
use Symfony\Bridge\PsrHttpMessage\Factory\HttpFoundationFactory;
use Symfony\Bridge\PsrHttpMessage\Factory\PsrHttpFactory;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Embedded MCP Streamable HTTP endpoint served directly by omega-api (no HTTP loopback).
 */
#[AsController]
final class EmbeddedMcpController
{
    public function __construct(
        private readonly McpServerFactory $serverFactory,
    ) {
    }

    #[Route('/mcp/health', name: 'omega_mcp_health', methods: ['GET'])]
    public function health(): JsonResponse
    {
        return new JsonResponse([
            'status' => 'Healthy',
            'service' => 'Omega MCP',
            'mode' => 'embedded',
            'transport' => 'streamable-http-stateless',
        ]);
    }

    /** RFC 9728 OAuth 2.0 Protected Resource Metadata for MCP clients. */
    #[Route('/.well-known/oauth-protected-resource', name: 'omega_mcp_protected_resource', methods: ['GET'])]
    public function protectedResourceMetadata(Request $request): JsonResponse
    {
        $origin = rtrim($request->getSchemeAndHttpHost(), '/');
        $base = rtrim($request->getBaseUrl(), '/');

        return new JsonResponse([
            'resource' => $origin.$base.'/mcp',
            'authorization_servers' => [$origin],
            'scopes_supported' => TokenScopes::ALL,
            'bearer_methods_supported' => ['header'],
            'resource_name' => 'Omega MCP Server',
        ]);
    }

    #[Route('/mcp', name: 'omega_mcp_handle', methods: ['POST', 'GET', 'DELETE'])]
    public function handle(Request $request): Response
    {
        $psr17 = new Psr17Factory();
        $psrRequest = (new PsrHttpFactory($psr17, $psr17, $psr17, $psr17))->createRequest($request);

        $transport = new StreamableHttpTransport($psrRequest, $psr17, $psr17, middleware: [
            new CorsMiddleware(),
            // The SDK takes only localhost by default, for local servers that ask for no sign-in. Here every
            // request needs a bearer token, so any host name of the API will do; the Origin is still checked.
            new DnsRebindingProtectionMiddleware(['*'], responseFactory: $psr17, streamFactory: $psr17),
        ]);
        $psrResponse = $this->serverFactory->create()->run($transport);

        return (new HttpFoundationFactory())->createResponse($psrResponse);
    }
}
