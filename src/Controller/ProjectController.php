<?php

namespace App\Controller;

use App\Entity\Project;
use App\Entity\User;
use App\Http\Input;
use App\Http\Json;
use App\Http\View;
use App\Service\ProjectService;
use App\Service\ProjectTemplateService;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

#[AsController]
class ProjectController
{
    private const VERSION = '/^\d+\.\d+\.\d+$/';
    private const VERSION_MESSAGE = 'Version must match semantic versioning format (x.y.z).';

    public function __construct(
        private readonly ProjectService $projects,
        private readonly ProjectTemplateService $templates,
    ) {
    }

    #[Route('/api/project-templates', methods: ['GET'])]
    public function templates(): JsonResponse
    {
        return Json::response($this->templates->list());
    }

    #[Route('/api/projects', methods: ['GET'])]
    public function list(#[CurrentUser] User $user): JsonResponse
    {
        return Json::response(array_map(View::project(...), $this->projects->listFor($user)));
    }

    #[Route('/api/projects', methods: ['POST'])]
    public function create(#[CurrentUser] User $user, Request $request): JsonResponse
    {
        $in = Input::json($request);
        $name = $in->string('name', true);
        $description = $in->string('description');
        $template = $in->string('template');
        $in->length('name', $name, 1, 100);
        $in->length('description', $description, 0, 500);
        $in->pattern('template', $template, '/^[a-z0-9-]+$/', 'Template must be a template id.');

        $environment = 'development';
        $version = '1.0.0';
        if ($settings = $in->object('settings')) {
            $environment = $settings->string('environment') ?? $environment;
            $version = $settings->string('version') ?? $version;
            $settings->pattern('version', $version, self::VERSION, self::VERSION_MESSAGE);
            $in->absorb('settings', $settings);
        }
        $in->validate();

        $project = $this->projects->create($user, $name, $description, $environment, $version, $template);

        return Json::response(View::project($project), 201);
    }

    #[Route('/api/projects/{projectId}', methods: ['GET'])]
    public function get(#[CurrentUser] User $user, string $projectId): JsonResponse
    {
        return Json::response(View::project($this->owned($user, $projectId)));
    }

    #[Route('/api/projects/{projectId}', methods: ['PATCH'])]
    public function update(#[CurrentUser] User $user, string $projectId, Request $request): JsonResponse
    {
        $in = Input::json($request);
        $name = $in->string('name');
        $description = $in->string('description');
        $in->length('name', $name, 1, 100);
        $in->length('description', $description, 0, 500);
        $environment = $version = null;
        if ($settings = $in->object('settings')) {
            $environment = $settings->string('environment');
            $version = $settings->string('version');
            $settings->pattern('version', $version, self::VERSION, self::VERSION_MESSAGE);
            $in->absorb('settings', $settings);
        }
        $in->validate();

        $project = $this->projects->update($this->owned($user, $projectId), $name, $description, $environment, $version);

        return Json::response(View::project($project));
    }

    #[Route('/api/projects/{projectId}', methods: ['DELETE'])]
    public function delete(#[CurrentUser] User $user, string $projectId): JsonResponse
    {
        $this->projects->delete($this->owned($user, $projectId));

        return Json::response(['status' => 'success', 'message' => 'Project workspace and all associated physical assets purged from disk.']);
    }

    private function owned(User $user, string $projectId): Project
    {
        return $this->projects->find($user, $projectId) ?? throw new NotFoundHttpException('Project not found');
    }
}
