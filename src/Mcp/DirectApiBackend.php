<?php

namespace App\Mcp;

use App\Entity\ApiToken;
use App\Entity\Asset;
use App\Entity\Package;
use App\Entity\PackageInstall;
use App\Entity\Project;
use App\Entity\User;
use App\Http\ProjectZip;
use App\Http\View;
use App\Repository\AssetRepository;
use App\Security\ApiTokenAuthenticator;
use App\Security\TokenScopes;
use App\Service\AssetService;
use App\Service\AssetTypes;
use App\Service\PackageInstaller;
use App\Service\PackageLibrary;
use App\Service\PackageStore;
use App\Service\ProjectRules;
use App\Service\ProjectService;
use App\Service\ProjectTemplateService;
use App\Service\ProjectTransferService;
use App\Service\ThumbnailService;
use App\Service\TransferLinks;
use Omega\Mcp\Backend\BackendException;
use Omega\Mcp\Backend\OmegaBackendInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\RequestStack;

/**
 * In-process OmegaBackendInterface implementation calling omega-api services directly
 * (no HTTP loopback), while enforcing User ownership, PAT/OAuth scopes, and project restrictions.
 */
final class DirectApiBackend implements OmegaBackendInterface
{
    public function __construct(
        private readonly Security $security,
        private readonly RequestStack $requests,
        private readonly ProjectService $projects,
        private readonly ProjectTemplateService $templates,
        private readonly ProjectTransferService $transfer,
        private readonly AssetService $assets,
        private readonly AssetRepository $assetRepo,
        private readonly ThumbnailService $thumbnails,
        private readonly PackageLibrary $packageLibrary,
        private readonly PackageInstaller $packageInstaller,
        private readonly PackageStore $packageStore,
        private readonly TransferLinks $links,
    ) {
    }

    public function listTemplates(): array
    {
        return $this->templates->list();
    }

    public function listProjects(): array
    {
        $user = $this->currentUser();
        $this->requireScope([TokenScopes::PROJECTS_READ, TokenScopes::PROJECTS_WRITE]);

        $projects = $this->projects->listFor($user);
        $token = $this->currentApiToken();
        if ($token !== null && $token->getProjectIds() !== null) {
            $projects = array_values(array_filter($projects, static fn (Project $p) => $token->allowsProject($p->getId())));
        }
        $extra = $this->projects->describe($projects);

        return array_map(static fn (Project $p) => View::project($p, $extra[$p->getId()]), $projects);
    }

    public function getProject(string $projectId): array
    {
        $this->requireScope([TokenScopes::PROJECTS_READ, TokenScopes::PROJECTS_WRITE]);
        $project = $this->ownedProject($projectId);

        return View::project($project, $this->projects->describe([$project])[$project->getId()]);
    }

    public function createProject(array $payload): array
    {
        $user = $this->currentUser();
        $this->requireScope([TokenScopes::PROJECTS_WRITE]);
        $this->forbidProjectRestricted('Project-restricted tokens cannot create projects.');

        $name = trim((string) ($payload['name'] ?? ''));
        if ($name === '') {
            throw new BackendException('Project name is required.', 400);
        }
        $description = isset($payload['description']) ? (string) $payload['description'] : null;
        $template = isset($payload['template']) && $payload['template'] !== '' ? (string) $payload['template'] : null;
        $settings = is_array($payload['settings'] ?? null) ? $payload['settings'] : [];
        $environment = (string) ($settings['environment'] ?? 'development');
        $version = (string) ($settings['version'] ?? '1.0.0');

        ProjectRules::check($name, $description, $environment, $version);

        $project = $this->projects->create($user, $name, $description, $environment, $version, $template);

        return View::project($project, $this->projects->describe([$project])[$project->getId()]);
    }

    public function updateProject(string $projectId, array $payload): array
    {
        $this->requireScope([TokenScopes::PROJECTS_WRITE]);
        $project = $this->ownedProject($projectId);

        $settings = is_array($payload['settings'] ?? null) ? $payload['settings'] : [];
        $text = static fn (array $from, string $field): ?string => isset($from[$field]) ? (string) $from[$field] : null;
        [$name, $description, $status] = [$text($payload, 'name'), $text($payload, 'description'), $text($payload, 'status')];
        [$environment, $version] = [$text($settings, 'environment'), $text($settings, 'version')];
        ProjectRules::check($name, $description, $environment, $version, $status);

        // Present, even as null, means set it; null clears it.
        $setStartScene = array_key_exists('startScene', $settings);
        if ($status !== null || $setStartScene) {
            $this->projects->setState($project, $status, $setStartScene, $text($settings, 'startScene'));
        }
        $project = $this->projects->update($project, $name, $description, $environment, $version);

        return View::project($project, $this->projects->describe([$project])[$project->getId()]);
    }

    public function duplicateProject(string $projectId, ?string $name = null): array
    {
        $this->requireScope([TokenScopes::PROJECTS_WRITE]);
        $this->forbidProjectRestricted('Project-restricted tokens cannot duplicate projects.');
        $source = $this->ownedProject($projectId);
        $copyName = ($name !== null && trim($name) !== '') ? trim($name) : $source->getName().' copy';
        $copy = $this->transfer->duplicate($source, $copyName);

        return View::project($copy, $this->projects->describe([$copy])[$copy->getId()]);
    }

    public function deleteProject(string $projectId): array
    {
        $this->requireScope([TokenScopes::PROJECTS_DELETE]);
        $project = $this->ownedProject($projectId);
        $this->projects->delete($project);

        return ['status' => 'success', 'message' => 'Project deleted.'];
    }

    public function createExportLink(string $projectId): array
    {
        $this->requireScope([TokenScopes::PROJECTS_READ, TokenScopes::PROJECTS_WRITE]);
        $this->requireScope([TokenScopes::ASSETS_READ, TokenScopes::ASSETS_WRITE]);
        $project = $this->ownedProject($projectId);

        return $this->links->forExport($this->currentRequest(), $this->currentUser(), $project);
    }

    public function createImportLink(?string $name = null): array
    {
        $this->requireScope([TokenScopes::PROJECTS_WRITE]);
        $this->forbidProjectRestricted('Project-restricted tokens cannot import projects.');

        return $this->links->forImport($this->currentRequest(), $this->currentUser(), ProjectZip::name($name));
    }

    public function getProjectRevision(string $projectId): array
    {
        $this->requireScope([TokenScopes::PROJECTS_READ, TokenScopes::PROJECTS_WRITE]);
        $project = $this->ownedProject($projectId);
        $latestAsset = $this->assetRepo->latestUpdatedAt($project->getId());
        $revision = sha1($project->getUpdatedAt().'|'.($latestAsset ?? ''));

        return [
            'projectId' => $project->getId(),
            'projectUpdatedAt' => $project->getUpdatedAt(),
            'latestAssetUpdatedAt' => $latestAsset,
            'revision' => $revision,
        ];
    }

    public function listAssets(string $projectId): array
    {
        $this->requireScope([TokenScopes::ASSETS_READ, TokenScopes::ASSETS_WRITE]);
        $project = $this->ownedProject($projectId);
        $assets = $this->assets->listFor($project);

        return [
            'projectId' => $project->getId(),
            'totalAssets' => count($assets),
            'totalSizeBytes' => array_sum(array_map(static fn (Asset $a) => $a->getSizeBytes(), $assets)),
            'assets' => array_map(fn (Asset $a) => View::asset(
                $a,
                !$this->assets->hasFile($a),
                ThumbnailService::supports($a) ? $this->thumbnails->updatedAt($a) : null,
            ), $assets),
            'folders' => $this->assets->folderPaths($project),
        ];
    }

    public function listTrash(string $projectId): array
    {
        $this->requireScope([TokenScopes::ASSETS_READ, TokenScopes::ASSETS_WRITE]);
        $project = $this->ownedProject($projectId);

        return array_map(static fn (Asset $a) => View::asset($a), $this->assets->listTrash($project));
    }

    public function readAssetText(string $projectId, string $assetId): string
    {
        return $this->readAssetBinary($projectId, $assetId);
    }

    public function readAssetBinary(string $projectId, string $assetId): string
    {
        $this->requireScope([TokenScopes::ASSETS_READ, TokenScopes::ASSETS_WRITE]);
        $asset = $this->ownedAsset($projectId, $assetId);
        $path = $this->assets->filePath($asset);
        if (!is_file($path)) {
            throw new BackendException("Asset file missing on disk for '$assetId'.", 404);
        }
        $bytes = file_get_contents($path);
        if ($bytes === false) {
            throw new BackendException("Failed to read asset '$assetId'.", 500);
        }

        return $bytes;
    }

    public function writeAssetText(string $projectId, string $assetId, string $text, ?string $expectedSha256 = null): array
    {
        $this->requireScope([TokenScopes::ASSETS_WRITE]);
        $asset = $this->ownedAsset($projectId, $assetId);

        if ($expectedSha256 !== null && $expectedSha256 !== '') {
            $current = (string) ($asset->getSha256() ?? '');
            if (!hash_equals($expectedSha256, $current)) {
                throw new BackendException(
                    "Conflict: asset sha256 changed (expected $expectedSha256, current $current). Re-read the asset before writing.",
                    409,
                );
            }
        }

        $updated = $this->assets->writeText($asset, $text);

        return View::asset($updated);
    }

    public function uploadAsset(
        string $projectId,
        string $virtualPath,
        string $content,
        ?string $assetType = null,
        string $onConflict = 'fail',
    ): array {
        $this->requireScope([TokenScopes::ASSETS_WRITE]);
        $project = $this->ownedProject($projectId);

        $tmp = tempnam(sys_get_temp_dir(), 'omega_mcp_');
        if ($tmp === false) {
            throw new BackendException('Unable to allocate temporary upload file.', 500);
        }
        try {
            file_put_contents($tmp, $content);
            $filename = basename($virtualPath);
            $mime = AssetTypes::safeMimeType($virtualPath, $tmp);
            $asset = $this->assets->upload(
                $project,
                $virtualPath,
                $assetType,
                $tmp,
                $filename,
                $mime,
                $onConflict,
            );
        } finally {
            @unlink($tmp);
        }

        return View::asset($asset);
    }

    public function moveAsset(string $projectId, string $assetId, array $payload): array
    {
        $this->requireScope([TokenScopes::ASSETS_WRITE]);
        $asset = $this->ownedAsset($projectId, $assetId);

        $updated = $this->assets->update(
            $asset,
            isset($payload['virtualPath']) ? (string) $payload['virtualPath'] : null,
            isset($payload['assetType']) ? (string) $payload['assetType'] : null,
            (string) ($payload['onConflict'] ?? 'fail'),
        );

        return View::asset($updated);
    }

    public function deleteAsset(string $projectId, string $assetId, bool $permanent = false): array
    {
        $this->requireScope([TokenScopes::ASSETS_WRITE]);
        $asset = $this->ownedAsset($projectId, $assetId);
        if ($permanent) {
            $this->assets->delete($asset);
        } else {
            $this->assets->trash($asset);
        }

        return ['status' => 'success'];
    }

    public function restoreAsset(string $projectId, string $assetId): array
    {
        $this->requireScope([TokenScopes::ASSETS_WRITE]);
        $asset = $this->ownedAsset($projectId, $assetId);

        return View::asset($this->assets->restore($asset));
    }

    public function getAssetUsages(string $projectId, string $assetId): array
    {
        $this->requireScope([TokenScopes::ASSETS_READ, TokenScopes::ASSETS_WRITE]);
        $asset = $this->ownedAsset($projectId, $assetId);

        return array_map(static fn (Asset $a) => [
            'id' => $a->getId(),
            'virtualPath' => $a->getVirtualPath(),
            'assetType' => $a->getAssetType(),
        ], $this->assets->usages($asset));
    }

    public function createFolder(string $projectId, string $path): array
    {
        $this->requireScope([TokenScopes::ASSETS_WRITE]);
        $project = $this->ownedProject($projectId);

        return ['path' => $this->assets->createFolder($project, $path)];
    }

    public function moveFolder(string $projectId, string $from, string $to): array
    {
        $this->requireScope([TokenScopes::ASSETS_WRITE]);
        $project = $this->ownedProject($projectId);

        return $this->assets->moveFolder($project, $from, $to);
    }

    public function deleteFolder(string $projectId, string $path): array
    {
        $this->requireScope([TokenScopes::ASSETS_WRITE]);
        $project = $this->ownedProject($projectId);

        return ['status' => 'success', 'trashed' => $this->assets->deleteFolder($project, $path)];
    }

    public function listPackages(): array
    {
        $user = $this->currentUser();
        $this->requireScope([TokenScopes::ASSETS_READ, TokenScopes::ASSETS_WRITE]);
        $this->forbidProjectRestricted('Project-restricted tokens cannot access the user package library.');

        return array_map(fn (Package $p) => $this->packageView($p), $this->packageLibrary->listFor($user));
    }

    public function createPackage(array $payload): array
    {
        $user = $this->currentUser();
        $this->requireScope([TokenScopes::ASSETS_WRITE]);
        $this->forbidProjectRestricted('Project-restricted tokens cannot modify the user package library.');

        $project = $this->ownedProject((string) ($payload['projectId'] ?? ''));
        $assetIds = array_values(array_map('strval', (array) ($payload['assetIds'] ?? [])));
        $name = trim((string) ($payload['name'] ?? ''));
        $description = isset($payload['description']) ? trim((string) $payload['description']) : null;

        return $this->packageView($this->packageLibrary->create($user, $project, $assetIds, $name, $description));
    }

    public function publishPackage(string $packageId, array $payload): array
    {
        $user = $this->currentUser();
        $this->requireScope([TokenScopes::ASSETS_WRITE]);
        $this->forbidProjectRestricted('Project-restricted tokens cannot modify the user package library.');

        $package = $this->ownedPackage($user, $packageId);
        $project = $this->ownedProject((string) ($payload['projectId'] ?? ''));
        $assetIds = array_values(array_map('strval', (array) ($payload['assetIds'] ?? [])));
        $description = isset($payload['description']) ? trim((string) $payload['description']) : null;

        $this->packageLibrary->publish($package, $project, $assetIds, $description);

        return $this->packageView($package);
    }

    public function updatePackage(string $packageId, array $payload): array
    {
        $user = $this->currentUser();
        $this->requireScope([TokenScopes::ASSETS_WRITE]);
        $this->forbidProjectRestricted('Project-restricted tokens cannot modify the user package library.');

        $package = $this->ownedPackage($user, $packageId);
        $name = isset($payload['name']) ? trim((string) $payload['name']) : null;
        $description = isset($payload['description']) ? trim((string) $payload['description']) : null;
        $this->packageLibrary->describe($package, $name, $description);

        return $this->packageView($package);
    }

    public function deletePackage(string $packageId): array
    {
        $user = $this->currentUser();
        $this->requireScope([TokenScopes::ASSETS_WRITE]);
        $this->forbidProjectRestricted('Project-restricted tokens cannot modify the user package library.');

        $this->packageLibrary->delete($this->ownedPackage($user, $packageId));

        return ['status' => 'success', 'message' => 'Package removed from the library.'];
    }

    public function listInstalledPackages(string $projectId): array
    {
        $this->requireScope([TokenScopes::ASSETS_READ, TokenScopes::ASSETS_WRITE]);
        $this->forbidProjectRestricted('Project-restricted tokens cannot list package installations.');
        $project = $this->ownedProject($projectId);

        return array_map(static fn (PackageInstall $install) => [
            'packageId' => $install->getPackage()->getId(),
            'version' => $install->getVersion(),
            'folder' => $install->getFolder(),
            'installedAt' => $install->getInstalledAt(),
        ], $this->packageInstaller->listFor($project));
    }

    public function installPackage(string $projectId, string $packageId): array
    {
        $user = $this->currentUser();
        $this->requireScope([TokenScopes::ASSETS_WRITE]);
        $this->forbidProjectRestricted('Project-restricted tokens cannot install packages.');

        $package = $this->ownedPackage($user, $packageId);
        $project = $this->ownedProject($projectId);
        $done = $this->packageInstaller->install($package, $project);
        /** @var PackageInstall $install */
        $install = $done['install'];

        return [
            'packageId' => $install->getPackage()->getId(),
            'version' => $install->getVersion(),
            'folder' => $install->getFolder(),
            'installedAt' => $install->getInstalledAt(),
            'added' => $done['added'],
            'updated' => $done['updated'],
            'scripts' => $done['scripts'],
        ];
    }

    private function currentUser(): User
    {
        $user = $this->security->getUser();
        if (!$user instanceof User) {
            throw new BackendException('Not authenticated.', 401);
        }

        return $user;
    }

    private function currentRequest(): Request
    {
        return $this->requests->getCurrentRequest() ?? throw new BackendException('Links need an HTTP request.', 500);
    }

    private function currentApiToken(): ?ApiToken
    {
        $request = $this->requests->getCurrentRequest();
        $token = $request?->attributes->get(ApiTokenAuthenticator::REQUEST_ATTRIBUTE);

        return $token instanceof ApiToken ? $token : null;
    }

    /** @param list<string> $anyOfScopes */
    private function requireScope(array $anyOfScopes): void
    {
        $token = $this->currentApiToken();
        if ($token === null) {
            return;
        }
        foreach ($anyOfScopes as $scope) {
            if ($token->hasScope($scope)) {
                return;
            }
        }

        throw new BackendException('Insufficient token scope.', 403);
    }

    private function forbidProjectRestricted(string $message): void
    {
        $token = $this->currentApiToken();
        if ($token !== null && $token->getProjectIds() !== null) {
            throw new BackendException($message, 403);
        }
    }

    private function ownedProject(string $projectId): Project
    {
        $user = $this->currentUser();
        $token = $this->currentApiToken();
        if ($token !== null && !$token->allowsProject($projectId)) {
            throw new BackendException('Project not found.', 404);
        }
        $project = $this->projects->find($user, $projectId);
        if ($project === null) {
            throw new BackendException('Project not found.', 404);
        }

        return $project;
    }

    private function ownedAsset(string $projectId, string $assetId): Asset
    {
        $project = $this->ownedProject($projectId);
        $asset = $this->assets->find($project, $assetId);
        if ($asset === null) {
            throw new BackendException('Asset not found.', 404);
        }

        return $asset;
    }

    private function ownedPackage(User $user, string $packageId): Package
    {
        $package = $this->packageLibrary->find($user, $packageId);
        if ($package === null) {
            throw new BackendException('Package not found.', 404);
        }

        return $package;
    }

    /** @return array<string, mixed> */
    private function packageView(Package $package): array
    {
        return View::package($package, $this->packageStore->pictureAt($package));
    }
}
