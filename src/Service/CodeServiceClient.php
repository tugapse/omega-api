<?php

namespace App\Service;

use Psr\Log\LoggerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Contracts\HttpClient\Exception\ExceptionInterface;
use Symfony\Contracts\HttpClient\HttpClientInterface;
use Symfony\Contracts\HttpClient\ResponseInterface;

/**
 * Gateway to omega-code-service (Node), which stores, type-checks and bundles
 * the project's scripts in the same storage folders. It has no auth of its
 * own: callers must have checked that the user owns the project.
 */
class CodeServiceClient
{
    private readonly string $baseUrl;

    public function __construct(
        private readonly HttpClientInterface $http,
        private readonly LoggerInterface $logger,
        #[Autowire(env: 'default::CODE_SERVICE_URL')] ?string $baseUrl = null,
    ) {
        $this->baseUrl = rtrim($baseUrl ?: 'http://localhost:3000/api', '/');
    }

    /** Returns null when the service fails or is unreachable. */
    public function request(string $method, string $path, array $options = []): ?ResponseInterface
    {
        try {
            $response = $this->http->request($method, $this->baseUrl.$path, $options + ['timeout' => 60]);
            $response->getStatusCode(); // forces the request so transport errors surface here

            return $response;
        } catch (ExceptionInterface $e) {
            $this->logger->error('[code-service] {method} {path} failed: {error}', ['method' => $method, 'path' => $path, 'error' => $e->getMessage()]);

            return null;
        }
    }

    public function projectPath(string $userId, string $projectId, string $suffix): string
    {
        return '/compiler/'.rawurlencode($userId).'/projects/'.rawurlencode($projectId).'/'.$suffix;
    }
}
