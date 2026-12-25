<?php

namespace App\Controller;

use App\Entity\Package;
use App\Entity\PackageInstall;
use App\Entity\Project;
use App\Entity\User;
use App\Http\Input;
use App\Http\Json;
use App\Http\ThumbnailResponse;
use App\Http\View;
use App\Service\PackageInstaller;
use App\Service\PackageLibrary;
use App\Service\PackageStore;
use App\Service\ProjectService;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

/** The user's library of asset packages, and putting them in projects. */
#[AsController]
class PackageController
{
    public function __construct(
        private readonly PackageLibrary $library,
        private readonly PackageInstaller $installer,
        private readonly PackageStore $store,
        private readonly ProjectService $projects,
    ) {
    }

    #[Route('/api/packages', methods: ['GET'])]
    public function list(#[CurrentUser] User $user): JsonResponse
    {
        return Json::response(array_map($this->view(...), $this->library->listFor($user)));
    }

    /** {projectId, assetIds, name, description?}: a new package with these files of the project. */
    #[Route('/api/packages', methods: ['POST'])]
    public function create(#[CurrentUser] User $user, Request $request): JsonResponse
    {
        $in = Input::json($request);
        $name = trim($in->string('name', true) ?? '');
        $in->length('name', $name, 1, 100);
        $description = $this->description($in);
        [$projectId, $assetIds] = $this->contents($in);
        $in->validate();

        return Json::response($this->view($this->library->create($user, $this->project($user, $projectId), $assetIds, $name, $description)), 201);
    }

    /** {projectId, assetIds, description?}: the package's next version, with these files. */
    #[Route('/api/packages/{packageId}/contents', methods: ['PUT'])]
    public function publish(#[CurrentUser] User $user, string $packageId, Request $request): JsonResponse
    {
        $package = $this->package($user, $packageId);
        $in = Input::json($request);
        $description = $this->description($in);
        [$projectId, $assetIds] = $this->contents($in);
        $in->validate();
        $this->library->publish($package, $this->project($user, $projectId), $assetIds, $description);

        return Json::response($this->view($package));
    }

    /** {name?, description?} */
    #[Route('/api/packages/{packageId}', methods: ['PATCH'])]
    public function update(#[CurrentUser] User $user, string $packageId, Request $request): JsonResponse
    {
        $package = $this->package($user, $packageId);
        $in = Input::json($request);
        $name = $in->string('name');
        $name = $name === null ? null : trim($name);
        $in->length('name', $name, 1, 100);
        $description = $this->description($in);
        $in->validate();
        $this->library->describe($package, $name, $description);

        return Json::response($this->view($package));
    }

    #[Route('/api/packages/{packageId}', methods: ['DELETE'])]
    public function delete(#[CurrentUser] User $user, string $packageId): JsonResponse
    {
        $this->library->delete($this->package($user, $packageId));

        return Json::response(['status' => 'success', 'message' => 'Package removed from the library.']);
    }

    #[Route('/api/packages/{packageId}/thumbnail', methods: ['GET'])]
    public function thumbnail(#[CurrentUser] User $user, string $packageId): BinaryFileResponse
    {
        return ThumbnailResponse::of($this->store->picture($this->package($user, $packageId)) ?? throw new NotFoundHttpException('No thumbnail'));
    }

    /** Body: the image (JPEG, PNG or WebP, up to 512 KB). Replaces the picture. */
    #[Route('/api/packages/{packageId}/thumbnail', methods: ['PUT'])]
    public function saveThumbnail(#[CurrentUser] User $user, string $packageId, Request $request): JsonResponse
    {
        $package = $this->package($user, $packageId);
        $this->store->savePicture($package, (string) $request->getContent());

        return Json::response($this->view($package));
    }

    /** The packages the project has, and which version of each. */
    #[Route('/api/projects/{projectId}/packages', methods: ['GET'])]
    public function installed(#[CurrentUser] User $user, string $projectId): JsonResponse
    {
        return Json::response(array_map(self::installView(...), $this->installer->listFor($this->project($user, $projectId))));
    }

    /** Puts the package in the project, or updates the files it has to the library's version. */
    #[Route('/api/projects/{projectId}/packages/{packageId}', methods: ['POST'])]
    public function install(#[CurrentUser] User $user, string $projectId, string $packageId): JsonResponse
    {
        $done = $this->installer->install($this->package($user, $packageId), $this->project($user, $projectId));

        return Json::response([...self::installView($done['install']), 'added' => $done['added'], 'updated' => $done['updated'], 'scripts' => $done['scripts']]);
    }

    /** @return array{string, string[]} the project's id and the asset ids */
    private function contents(Input $in): array
    {
        $projectId = $in->string('projectId', true) ?? '';
        $ids = $in->raw('assetIds');
        if (!is_array($ids) || $ids === [] || array_filter($ids, static fn ($id) => !is_string($id)) !== []) {
            $in->error('assetIds', 'The assetIds field must be a list with at least one asset id.');
            $ids = [];
        }

        return [$projectId, array_values($ids)];
    }

    private function description(Input $in): ?string
    {
        $description = $in->string('description');
        $in->length('description', $description, 0, 500);

        return $description === null ? null : trim($description);
    }

    private function view(Package $package): array
    {
        return View::package($package, $this->store->pictureAt($package));
    }

    private static function installView(PackageInstall $install): array
    {
        return [
            'packageId' => $install->getPackage()->getId(),
            'version' => $install->getVersion(),
            'folder' => $install->getFolder(),
            'installedAt' => $install->getInstalledAt(),
        ];
    }

    private function package(User $user, string $packageId): Package
    {
        return $this->library->find($user, $packageId) ?? throw new NotFoundHttpException('Package not found');
    }

    private function project(User $user, string $projectId): Project
    {
        return $this->projects->find($user, $projectId) ?? throw new NotFoundHttpException('Project not found');
    }
}
