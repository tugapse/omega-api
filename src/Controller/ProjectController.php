<?php

namespace App\Controller;

use App\Entity\ApiToken;
use App\Entity\Project;
use App\Entity\User;
use App\Http\Input;
use App\Http\Json;
use App\Http\View;
use App\Repository\AssetRepository;
use App\Security\ApiTokenAuthenticator;
use App\Service\ProjectService;
use App\Service\ProjectTemplateService;
use App\Service\ProjectTransferService;
use App\Http\ThumbnailResponse;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\ResponseHeaderBag;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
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
    private const ENVIRONMENTS = ['development', 'staging', 'production'];

    public function __construct(
        private readonly ProjectService $projects,
        private readonly ProjectTemplateService $templates,
        private readonly ProjectTransferService $transfer,
        private readonly AssetRepository $assets,
    ) {
    }

    #[Route('/api/project-templates', methods: ['GET'])]
    public function templates(): JsonResponse
    {
        return Json::response($this->templates->list());
    }

    #[Route('/api/project-templates/{templateId}/preview', methods: ['GET'])]
    public function templatePreview(string $templateId): BinaryFileResponse
    {
        $path = $this->templates->previewPath($templateId) ?? throw new NotFoundHttpException('No preview');
        $response = new BinaryFileResponse($path, 200, ['Content-Type' => 'image/jpeg'], false, null, false, true);
        $response->setPrivate();
        $response->setMaxAge(3600);

        return $response;
    }

    #[Route('/api/projects', methods: ['GET'])]
    public function list(#[CurrentUser] User $user, Request $request): JsonResponse
    {
        $projects = $this->projects->listFor($user);
        $apiToken = $request->attributes->get(ApiTokenAuthenticator::REQUEST_ATTRIBUTE);
        if ($apiToken instanceof ApiToken && $apiToken->getProjectIds() !== null) {
            $projects = array_values(array_filter($projects, static fn (Project $p) => $apiToken->allowsProject($p->getId())));
        }
        $extra = $this->projects->describe($projects);

        return Json::response(array_map(fn (Project $p) => View::project($p, $extra[$p->getId()]), $projects));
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
            if (!in_array($environment, self::ENVIRONMENTS, true)) {
                $settings->error('environment', 'Environment must be one of: '.implode(', ', self::ENVIRONMENTS).'.');
            }
            $version = $settings->string('version') ?? $version;
            $settings->pattern('version', $version, self::VERSION, self::VERSION_MESSAGE);
            $in->absorb('settings', $settings);
        }
        $in->validate();

        $project = $this->projects->create($user, $name, $description, $environment, $version, $template);

        return Json::response(View::project($project, $this->projects->describe([$project])[$project->getId()]), 201);
    }

    #[Route('/api/projects/{projectId}', methods: ['GET'])]
    public function get(#[CurrentUser] User $user, string $projectId): JsonResponse
    {
        return $this->view($this->owned($user, $projectId));
    }

    /** Lightweight revision stamp for editor polling (supports ETag / 304 Not Modified). */
    #[Route('/api/projects/{projectId}/revision', methods: ['GET'])]
    public function revision(#[CurrentUser] User $user, string $projectId, Request $request): JsonResponse
    {
        $project = $this->owned($user, $projectId);
        $latestAsset = $this->assets->latestUpdatedAt($project->getId());
        $revision = sha1($project->getUpdatedAt().'|'.($latestAsset ?? ''));

        $response = new JsonResponse();
        $response->setPrivate();
        $response->headers->set('Cache-Control', 'private, no-cache');
        $response->setEtag($revision);
        if ($response->isNotModified($request)) {
            return $response;
        }

        $response->setData([
            'projectId' => $project->getId(),
            'projectUpdatedAt' => $project->getUpdatedAt(),
            'latestAssetUpdatedAt' => $latestAsset,
            'revision' => $revision,
        ]);

        return $response;
    }

    /** A copy of the project: {name?} (default "<name> copy"). */
    #[Route('/api/projects/{projectId}/duplicate', methods: ['POST'])]
    public function duplicate(#[CurrentUser] User $user, string $projectId, Request $request): JsonResponse
    {
        $source = $this->owned($user, $projectId);
        $in = Input::json($request);
        $name = $in->string('name') ?? $source->getName().' copy';
        $in->length('name', $name, 1, 100);
        $in->validate();

        $copy = $this->transfer->duplicate($source, $name);

        return Json::response(View::project($copy, $this->projects->describe([$copy])[$copy->getId()]), 201);
    }

    /** The project as a zip (manifest.json, files/, thumbnails/) to keep or import elsewhere. */
    #[Route('/api/projects/{projectId}/export', methods: ['GET'])]
    public function export(#[CurrentUser] User $user, string $projectId): BinaryFileResponse
    {
        $project = $this->owned($user, $projectId);
        $response = new BinaryFileResponse($this->transfer->export($project), 200, ['Content-Type' => 'application/zip'], false);
        $response->setContentDisposition(ResponseHeaderBag::DISPOSITION_ATTACHMENT, $project->getSlug().'.omega.zip', 'project.omega.zip');
        $response->deleteFileAfterSend(true);

        return $response;
    }

    /** multipart/form-data: file (a zip from export), name (optional). */
    #[Route('/api/projects/import', methods: ['POST'])]
    public function import(#[CurrentUser] User $user, Request $request): JsonResponse
    {
        $file = $request->files->get('file');
        if (!$file instanceof UploadedFile || !$file->isValid()) {
            throw new BadRequestHttpException('No file was uploaded.');
        }
        $name = $request->request->get('name');
        if (is_string($name) && (trim($name) === '' || mb_strlen($name) > 100)) {
            throw new BadRequestHttpException('Name must be 1 to 100 characters.');
        }

        $project = $this->transfer->import($user, $file->getPathname(), is_string($name) ? trim($name) : null);

        return Json::response(View::project($project, $this->projects->describe([$project])[$project->getId()]), 201);
    }

    /** The editor opened a scene of the project (the hub's "Last opened" and "Continue"). */
    #[Route('/api/projects/{projectId}/opened', methods: ['POST'])]
    public function opened(#[CurrentUser] User $user, string $projectId, Request $request): JsonResponse
    {
        $in = Input::json($request);
        $sceneId = $in->string('sceneId');
        $in->pattern('sceneId', $sceneId, '/^[0-9a-f-]{36}$/i', 'sceneId must be an asset id.');
        $in->validate();

        return $this->view($this->projects->markOpened($this->owned($user, $projectId), $sceneId));
    }

    private function view(Project $project): JsonResponse
    {
        return Json::response(View::project($project, $this->projects->describe([$project])[$project->getId()]));
    }

    /** The project's picture (its start, last opened or newest scene's thumbnail). */
    #[Route('/api/projects/{projectId}/thumbnail', methods: ['GET'])]
    public function thumbnail(#[CurrentUser] User $user, string $projectId): BinaryFileResponse
    {
        $path = $this->projects->thumbnailPath($this->owned($user, $projectId)) ?? throw new NotFoundHttpException('No thumbnail');

        return ThumbnailResponse::of($path);
    }

    #[Route('/api/projects/{projectId}', methods: ['PATCH'])]
    public function update(#[CurrentUser] User $user, string $projectId, Request $request): JsonResponse
    {
        $in = Input::json($request);
        $name = $in->string('name');
        $description = $in->string('description');
        $in->length('name', $name, 1, 100);
        $in->length('description', $description, 0, 500);
        $status = $in->string('status');
        if ($status !== null && !in_array($status, Project::STATUSES, true)) {
            $in->error('status', 'Status must be one of: '.implode(', ', Project::STATUSES).'.');
        }
        $environment = $version = $startScene = null;
        $setStartScene = false;
        if ($settings = $in->object('settings')) {
            $environment = $settings->string('environment');
            if ($environment !== null && !in_array($environment, self::ENVIRONMENTS, true)) {
                $settings->error('environment', 'Environment must be one of: '.implode(', ', self::ENVIRONMENTS).'.');
            }
            $version = $settings->string('version');
            $settings->pattern('version', $version, self::VERSION, self::VERSION_MESSAGE);
            // Present (even null) means set it; null clears it.
            $setStartScene = array_key_exists('startscene', array_change_key_case((array) ($in->raw('settings') ?? []), CASE_LOWER));
            $startScene = $settings->string('startScene');
            $settings->pattern('startScene', $startScene, '/^[0-9a-f-]{36}$/i', 'startScene must be an asset id.');
            $in->absorb('settings', $settings);
        }
        $in->validate();

        $project = $this->owned($user, $projectId);
        if ($name !== null || $description !== null || $environment !== null || $version !== null) {
            $project = $this->projects->update($project, $name, $description, $environment, $version);
        }
        if ($status !== null || $setStartScene) {
            $project = $this->projects->setState($project, $status, $setStartScene, $startScene);
        }

        return $this->view($project);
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
