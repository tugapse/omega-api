<?php

namespace App\Controller;

use App\Entity\ApiToken;
use App\Entity\User;
use App\Http\Input;
use App\Http\Json;
use App\Security\TokenScopes;
use App\Service\ApiTokenService;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

#[AsController]
class TokenController
{
    public function __construct(
        private readonly ApiTokenService $tokens,
    ) {
    }

    #[Route('/api/users/me/tokens', methods: ['GET'])]
    public function list(#[CurrentUser] User $user): JsonResponse
    {
        return Json::response([
            'tokens' => array_map($this->view(...), $this->tokens->listFor($user)),
            'availableScopes' => TokenScopes::ALL,
        ]);
    }

    #[Route('/api/users/me/tokens', methods: ['POST'])]
    public function create(#[CurrentUser] User $user, Request $request): JsonResponse
    {
        $in = Input::json($request);
        $name = $in->string('name', true);
        $in->length('name', $name, 1, 100);

        $rawScopes = $in->raw('scopes');
        if ($rawScopes !== null && !is_array($rawScopes) && !is_string($rawScopes)) {
            $in->error('scopes', 'The scopes field must be an array of scope strings.');
        } elseif ($rawScopes !== null) {
            $invalid = TokenScopes::invalid($rawScopes);
            if ($invalid !== []) {
                $in->error('scopes', 'Unknown scopes: '.implode(', ', $invalid).'.');
            }
        }
        $scopes = $rawScopes !== null ? TokenScopes::normalize($rawScopes) : TokenScopes::DEFAULT;
        if ($scopes === []) {
            $in->error('scopes', 'At least one valid scope is required.');
        }

        $projectIds = null;
        $rawProjects = $in->raw('projectIds');
        if ($rawProjects !== null) {
            if (!is_array($rawProjects) || !array_is_list($rawProjects)) {
                $in->error('projectIds', 'The projectIds field must be an array of project UUIDs.');
            } else {
                $projectIds = [];
                foreach ($rawProjects as $pid) {
                    if (!is_string($pid) || !preg_match('/^[0-9a-f-]{36}$/i', $pid)) {
                        $in->error('projectIds', 'Each projectId must be a valid UUID.');
                        break;
                    }
                    $projectIds[] = $pid;
                }
            }
        }

        $expiresInSeconds = null;
        $rawDays = $in->raw('expiresInDays');
        if ($rawDays !== null) {
            if (!is_int($rawDays) || $rawDays < 1 || $rawDays > 365) {
                $in->error('expiresInDays', 'expiresInDays must be an integer between 1 and 365.');
            } else {
                $expiresInSeconds = $rawDays * 86400;
            }
        }

        $in->validate();

        $issued = $this->tokens->create($user, $name, $scopes, $projectIds, $expiresInSeconds);

        return Json::response([
            ...$this->view($issued['token']),
            'token' => $issued['plaintext'],
        ], 201);
    }

    #[Route('/api/users/me/tokens/{tokenId}', methods: ['DELETE'], requirements: ['tokenId' => '[0-9a-fA-F-]{36}'])]
    public function revoke(#[CurrentUser] User $user, string $tokenId): JsonResponse
    {
        if (!$this->tokens->revoke($user, $tokenId)) {
            throw new NotFoundHttpException('Token not found');
        }

        return Json::response(['status' => 'success', 'message' => 'Token revoked.']);
    }

    /** @return array<string, mixed> */
    private function view(ApiToken $token): array
    {
        return [
            'id' => $token->getId(),
            'name' => $token->getName(),
            'source' => $token->getSource(),
            'clientId' => $token->getClientId(),
            'prefix' => $token->getPrefix(),
            'scopes' => $token->getScopes(),
            'projectIds' => $token->getProjectIds(),
            'expiresAt' => $token->getExpiresAt(),
            'lastUsedAt' => $token->getLastUsedAt(),
            'createdAt' => $token->getCreatedAt(),
        ];
    }
}
