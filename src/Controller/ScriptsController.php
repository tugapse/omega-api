<?php

namespace App\Controller;

use App\Entity\User;
use App\Http\Json;
use App\Service\CodeServiceClient;
use App\Service\ProjectService;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

/**
 * Legacy compile endpoint (the editor uses .../code/compile). Kept for parity
 * with omega-api-cs, but here it checks that the caller owns the project.
 */
#[AsController]
class ScriptsController
{
    public function __construct(
        private readonly CodeServiceClient $code,
        private readonly ProjectService $projects,
    ) {
    }

    #[Route('/api/projects/{projectId}/scripts/compile', methods: ['POST'])]
    public function compile(#[CurrentUser] User $user, string $projectId): JsonResponse
    {
        if ($this->projects->find($user, $projectId) === null) {
            throw new NotFoundHttpException('Project not found');
        }

        $response = $this->code->request('POST', '/compile', [
            'json' => ['projectUuid' => $projectId, 'userUuid' => $user->getId()],
            'timeout' => 120,
        ]);
        if ($response === null) {
            return Json::response(['detail' => 'Compilation runner failed.', 'errors' => null, 'systemError' => 'Compiler microservice unreachable.'], 400);
        }

        $data = json_decode($response->getContent(false), true);
        $data = is_array($data) ? array_change_key_case($data, CASE_LOWER) : [];
        if ($response->getStatusCode() >= 300) {
            return Json::response([
                'detail' => 'Compilation runner failed.',
                'errors' => $data['errors'] ?? null,
                'systemError' => $data['systemerrormessage'] ?? null,
            ], 400);
        }

        return Json::response(['status' => 'success', 'code' => $data['code'] ?? null]);
    }
}
