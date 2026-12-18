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

        // Prevent PATs from minting or revoking other tokens or approving OAuth flows.
        if (str_starts_with($path, '/api/users/me/tokens') || str_starts_with($path, '/api/oauth/')) {
            throw new AccessDeniedHttpException('This endpoint requires a user session token.');
        }

        $required = $this->requiredScopes($path, $method);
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

    /**
     * Returns any-of scopes that satisfy the request (empty = allowed for any valid token).
     *
     * @return string[]
     */
    private function requiredScopes(string $path, string $method): array
    {
        if (str_contains($path, '/assets')) {
            return match ($method) {
                'GET', 'HEAD' => [TokenScopes::ASSETS_READ, TokenScopes::ASSETS_WRITE],
                default => [TokenScopes::ASSETS_WRITE, TokenScopes::SCENES_WRITE, TokenScopes::SCRIPTS_WRITE],
            };
        }

        if (str_starts_with($path, '/api/projects')) {
            if ($method === 'DELETE' && preg_match('#^/api/projects/[^/]+$#', $path)) {
                return [TokenScopes::PROJECTS_DELETE];
            }

            return match ($method) {
                'GET', 'HEAD' => [TokenScopes::PROJECTS_READ, TokenScopes::PROJECTS_WRITE],
                default => [TokenScopes::PROJECTS_WRITE],
            };
        }

        return [];
    }
}
