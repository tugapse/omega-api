<?php

namespace App\Service;

use App\Dto\Asset\AssetUpdateRequestDto;
use App\Dto\Asset\AssetTextUpdateDto;
use App\Entity\Asset;
use App\Entity\Project;
use App\Interfaces\IAssetService;
use App\Interfaces\IPathResolverService;
use App\Repository\AssetRepository;
use App\Repository\ProjectRepository;
use Psr\Log\LoggerInterface;
use Symfony\Component\Filesystem\Exception\IOExceptionInterface;
use Symfony\Component\Filesystem\Filesystem;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;

class AssetService implements IAssetService
{
    private AssetRepository $assetRepository;
    private ProjectRepository $projectRepository;
    private IPathResolverService $pathResolver;
    private Filesystem $filesystem;
    private LoggerInterface $logger;

    public function __construct(
        AssetRepository $assetRepository,
        ProjectRepository $projectRepository,
        IPathResolverService $pathResolver,
        Filesystem $filesystem,
        LoggerInterface $logger
    ) {
        $this->assetRepository = $assetRepository;
        $this->projectRepository = $projectRepository;
        $this->pathResolver = $pathResolver;
        $this->filesystem = $filesystem;
        $this->logger = $logger;
    }

    private function getProjectForUser(string $projectId, string $userUuid): Project
    {
        $project = $this->projectRepository->find($projectId);

        if (!$project) {
            throw new NotFoundHttpException('Project not found.');
        }

        if ($project->getOwner()->getId() !== $userUuid) {
            throw new AccessDeniedException('User does not have access to this project.');
        }

        return $project;
    }

    private function getAssetForUser(string $assetId, string $userUuid): Asset
    {
        $asset = $this->assetRepository->find($assetId);

        if (!$asset) {
            throw new NotFoundHttpException('Asset not found.');
        }

        if ($asset->getProject()->getOwner()->getId() !== $userUuid) {
            throw new AccessDeniedException('User does not have access to this asset.');
        }

        return $asset;
    }

    private function getProjectAssetsStoragePath(Project $project): string
    {
        $storageRoot = $this->pathResolver->resolveStorageRoot();
        return sprintf(
            '%s%s%s%s%s%s%s%s%s',
            $storageRoot,
            DIRECTORY_SEPARATOR,
            $project->getOwner()->getId(),
            DIRECTORY_SEPARATOR,
            'projects',
            DIRECTORY_SEPARATOR,
            $project->getId(),
            DIRECTORY_SEPARATOR,
            'assets'
        );
    }

    public function getProjectAssets(string $projectId, string $userUuid): array
    {
        $this->getProjectForUser($projectId, $userUuid); // Authorize
        return $this->assetRepository->findBy(['project' => $projectId]);
    }

    public function uploadAsset(string $projectId, string $userUuid, UploadedFile $file, string $virtualPath, string $assetType): Asset
    {
        $project = $this->getProjectForUser($projectId, $userUuid);

        $asset = new Asset();
        $asset->setProject($project);
        $asset->setType($assetType);
        $asset->setVirtualPath($virtualPath);
        $asset->setDiskPath(''); // Will be set after move
        $asset->setFileName($file->getClientOriginalName());
        $asset->setMimeType($file->getMimeType() ?? 'application/octet-stream');
        $asset->setFileSize($file->getSize());

        $this->assetRepository->save($asset, true); // Save to get ID

        $storagePath = $this->getProjectAssetsStoragePath($project);
        $newFilename = $asset->getId() . '.' . $file->guessExtension();

        try {
            $file->move($storagePath, $newFilename);
            $asset->setDiskPath($newFilename);
            $this->assetRepository->save($asset, true);
            $this->logger->info(sprintf('Asset file uploaded for project %s: %s', $projectId, $newFilename));
        } catch (\Exception $e) {
            $this->logger->error(sprintf('Failed to move uploaded asset file: %s', $e->getMessage()));
            $this->assetRepository->remove($asset, true);
            throw $e;
        }

        return $asset;
    }

    public function getAssetForDownload(string $assetId, string $userUuid): Asset
    {
        return $this->getAssetForUser($assetId, $userUuid);
    }

    public function getAssetText(string $assetId, string $userUuid): string
    {
        $asset = $this->getAssetForUser($assetId, $userUuid);

        if (!in_array($asset->getType(), ['script', 'scene', 'settings'])) {
             throw new \InvalidArgumentException('This asset type is not text-editable.');
        }

        $filePath = $this->getProjectAssetsStoragePath($asset->getProject()) . DIRECTORY_SEPARATOR . $asset->getDiskPath();

        if (!$this->filesystem->exists($filePath)) {
            $this->logger->error(sprintf('Asset file not found on disk for asset ID %s at path %s', $assetId, $filePath));
            throw new NotFoundHttpException('Asset file not found on disk.');
        }

        return file_get_contents($filePath);
    }

    public function updateAssetMetadata(string $assetId, string $userUuid, AssetUpdateRequestDto $dto): Asset
    {
        $asset = $this->getAssetForUser($assetId, $userUuid);

        if ($dto->virtualPath !== null) {
            $asset->setVirtualPath($dto->virtualPath);
        }

        $asset->setUpdatedAt(new \DateTimeImmutable());
        $this->assetRepository->save($asset, true);

        return $asset;
    }

    public function updateAssetTextContent(string $assetId, string $userUuid, AssetTextUpdateDto $dto): Asset
    {
        $asset = $this->getAssetForUser($assetId, $userUuid);

        if (!in_array($asset->getType(), ['script', 'scene', 'settings'])) {
             throw new \InvalidArgumentException('This asset type is not text-editable.');
        }

        $filePath = $this->getProjectAssetsStoragePath($asset->getProject()) . DIRECTORY_SEPARATOR . $asset->getDiskPath();

        try {
            $this->filesystem->dumpFile($filePath, $dto->content);
            $asset->setFileSize(strlen($dto->content));
            $asset->setUpdatedAt(new \DateTimeImmutable());
            $this->assetRepository->save($asset, true);
            $this->logger->info(sprintf('Updated text content for asset %s', $assetId));
        } catch (IOExceptionInterface $e) {
            $this->logger->error(sprintf('Failed to write text content for asset %s: %s', $assetId, $e->getMessage()));
            throw $e;
        }

        return $asset;
    }

    public function deleteAsset(string $assetId, string $userUuid): void
    {
        $asset = $this->getAssetForUser($assetId, $userUuid);
        $project = $asset->getProject();
        $diskPath = $asset->getDiskPath();

        // 1. Delete file from filesystem
        $filePath = $this->getProjectAssetsStoragePath($project) . DIRECTORY_SEPARATOR . $diskPath;
        try {
            if ($this->filesystem->exists($filePath)) {
                $this->filesystem->remove($filePath);
                $this->logger->info(sprintf('Successfully deleted asset file: %s', $filePath));
            } else {
                $this->logger->warning(sprintf('Asset file not found for deletion, but proceeding with DB removal. Path: %s', $filePath));
            }
        } catch (IOExceptionInterface $e) {
            $this->logger->error(sprintf('Failed to delete asset file %s: %s', $filePath, $e->getMessage()));
            throw $e;
        }

        // 2. Delete database record
        $this->assetRepository->remove($asset, true);
        $this->logger->info(sprintf('Successfully deleted asset entity with ID: %s', $assetId));
    }
}