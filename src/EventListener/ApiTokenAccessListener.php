<?php

namespace App\EventListener;

use App\Entity\ApiToken;
use App\Security\ApiTokenAuthenticator;
use App\Security\TokenScopes;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\ControllerEvent;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * Enforces token scopes and optional project restrictions for requests authenticated via ApiToken.
 * Uses a default-deny policy for endpoints not explicitly exposed to API tokens.
 * Standard JWT sessions from the web editor are unaffected.
 */
final class ApiTokenAccessListener
{
    #[AsEventListener(event: KernelEvents::CONTROLLER)]
    public function onController(ControllerEvent $event): void
    {
        if (!$event->isMainRequest()) {
            return;
        }
        $request = $event->getRequest();
        $token = $request->attributes->get(ApiTokenAuthenticator::REQUEST_ATTRIBUTE);
        if (!$token instanceof ApiToken) {
            return;
        }

        $path = $request->getPathInfo();
        $method = strtoupper($request->getMethod());

        // Enforce optional project restriction (return 404 to avoid leaking existence).
        $projectId = $request->attributes->get('projectId');
        if (is_string($projectId) && !$token->allowsProject($projectId)) {
            throw new NotFoundHttpException('Project not found');
        }

        // Project-restricted tokens cannot create, import or duplicate projects outside their allowlist.
        if ($token->getProjectIds() !== null && $this->createsNewProject($path, $method)) {
            throw new AccessDeniedHttpException('Project-restricted tokens cannot create or duplicate projects.');
        }

        $required = $this->requiredScopes($path, $method);
        if ($required === null) {
            throw new AccessDeniedHttpException('This endpoint requires a user session token.');
        }
        if ($required === []) {
            return;
        }

        foreach ($required as $scope) {
            if ($token->hasScope($scope)) {
                return;
            }
        }

        throw new AccessDeniedHttpException('Insufficient token scope.');
    }

    private function createsNewProject(string $path, string $method): bool
    {
        if ($method !== 'POST') {
            return false;
        }

        return $path === '/api/projects'
            || $path === '/api/projects/import'
            || $path === '/api/projects/import-link'
            || (bool) preg_match('#^/api/projects/[^/]+/duplicate$#', $path);
    }

    /**
     * Returns any-of scopes that satisfy the request, [] for allowed without a specific scope,
     * or null when the endpoint is forbidden for API tokens (default-deny).
     *
     * @return string[]|null
     */
    private function requiredScopes(string $path, string $method): ?array
    {
        // Embedded MCP enforces per-operation scopes and project restrictions inside DirectApiBackend.
        if ($path === '/mcp' || $path === '/mcp/health') {
            return [];
        }

        if (str_starts_with($path, '/api/project-templates') && in_array($method, ['GET', 'HEAD'], true)) {
            return [];
        }

        if (preg_match('#^/api/projects/[^/]+/assets(?:/|$)#', $path)) {
            return match ($method) {
                'GET', 'HEAD' => [TokenScopes::ASSETS_READ, TokenScopes::ASSETS_WRITE],
                default => [TokenScopes::ASSETS_WRITE],
            };
        }

        // The library is the user's, not a project's: a token for some projects must not read it through them.
        if (preg_match('#^/api/projects/[^/]+/packages(?:/|$)#', $path)) {
            return null;
        }

        // It gives the project's files too, and changes nothing.
        if (preg_match('#^/api/projects/[^/]+/export-link$#', $path)) {
            return [TokenScopes::ASSETS_READ, TokenScopes::ASSETS_WRITE];
        }

        if ($path === '/api/projects' || str_starts_with($path, '/api/projects/')) {
            if ($method === 'DELETE' && preg_match('#^/api/projects/[^/]+$#', $path)) {
                return [TokenScopes::PROJECTS_DELETE];
            }

            return match ($method) {
                'GET', 'HEAD' => [TokenScopes::PROJECTS_READ, TokenScopes::PROJECTS_WRITE],
                default => [TokenScopes::PROJECTS_WRITE],
            };
        }

        return null;
    }
}
