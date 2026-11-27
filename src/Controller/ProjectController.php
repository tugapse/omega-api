<?php

namespace App\Controller;

use App\Dto\Project\ProjectCreateDto;
use App\Dto\Project\ProjectUpdateDto;
use App\Entity\User;
use App\Interfaces\IProjectService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Annotation\Route;
use Symfony\Component\Serializer\SerializerInterface;
use Symfony\Component\Validator\Validator\ValidatorInterface;
use Sensio\Bundle\FrameworkExtraBundle\Configuration\IsGranted;

#[Route('/api/projects')]
class ProjectController extends AbstractController
{
    private IProjectService $projectService;
    private SerializerInterface $serializer;
    private ValidatorInterface $validator;

    public function __construct(
        IProjectService $projectService,
        SerializerInterface $serializer,
        ValidatorInterface $validator
    ) {
        $this->projectService = $projectService;
        $this->serializer = $serializer;
        $this->validator = $validator;
    }

    /**
     * @param Request $request
     * @return JsonResponse
     */
    #[Route('', name: 'project_create', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function createProject(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        /** @var ProjectCreateDto $dto */
        $dto = $this->serializer->deserialize($request->getContent(), ProjectCreateDto::class, 'json');

        $errors = $this->validator->validate($dto);
        if (count($errors) > 0) {
            return $this->json(['errors' => (string) $errors], Response::HTTP_BAD_REQUEST);
        }

        $project = $this->projectService->createProject($dto, $user);

        return $this->json($project, Response::HTTP_CREATED);
    }

    /**
     * @return JsonResponse
     */
    #[Route('', name: 'project_list', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function listProjects(): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();
        $projects = $this->projectService->listProjectsByOwner($user->getId());

        return $this->json($projects);
    }

    /**
     * @param string $id
     * @return JsonResponse
     */
    #[Route('/{id}', name: 'project_get', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function getProject(string $id): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();
        $project = $this->projectService->getProject($id, $user->getId());

        if (!$project) {
            return $this->json(['message' => 'Project not found or you do not have permission.'], Response::HTTP_NOT_FOUND);
        }

        return $this->json($project);
    }

    /**
     * @param string $id
     * @param Request $request
     * @return JsonResponse
     */
    #[Route('/{id}', name: 'project_update', methods: ['PATCH'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function updateProject(string $id, Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        /** @var ProjectUpdateDto $dto */
        $dto = $this->serializer->deserialize($request->getContent(), ProjectUpdateDto::class, 'json');
        
        $errors = $this->validator->validate($dto);
        if (count($errors) > 0) {
            return $this->json(['errors' => (string) $errors], Response::HTTP_BAD_REQUEST);
        }

        $updatedProject = $this->projectService->updateProject($id, $dto, $user->getId());

        if (!$updatedProject) {
            return $this->json(['message' => 'Project not found or you do not have permission.'], Response::HTTP_NOT_FOUND);
        }

        return $this->json($updatedProject);
    }

    /**
     * @param string $id
     * @return JsonResponse
     */
    #[Route('/{id}', name: 'project_delete', methods: ['DELETE'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function deleteProject(string $id): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();
        $success = $this->projectService->deleteProject($id, $user->getId());

        if (!$success) {
            return $this->json(['message' => 'Project not found or you do not have permission.'], Response::HTTP_NOT_FOUND);
        }

        return $this->json(['message' => 'Project deleted successfully.'], Response::HTTP_OK);
    }
}