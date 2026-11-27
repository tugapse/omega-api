<?php

namespace App\Controller;

use App\Services\AuthService;
use App\Service\CompilerService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Annotation\Route;

#[Route('/api/projects/{projectId}/scripts')]
class ScriptsController extends AbstractController
{
    public function __construct(
        private readonly CompilerService $scriptService,
        private readonly AuthService $authService
    ) {
    }

    #[Route('/compile', name: 'scripts_compile', methods: ['POST'])]
    public function compile(string $projectId): JsonResponse
    {
        // The auth service should handle throwing an exception if the user is not authenticated.
        $this->authService->getAuthenticatedUser();

        $result = $this->scriptService->compileProject($projectId);

        if (!$result->success) {
            return $this->json([
                'detail' => 'Compilation runner failed.',
                'errors' => $result->errors,
                'systemError' => $result->systemErrorMessage
            ], Response::HTTP_BAD_REQUEST);
        }

        return $this->json([
            'status' => 'success',
            'code' => $result->code
        ]);
    }
}