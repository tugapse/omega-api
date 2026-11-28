<?php

namespace App\Service;

use App\Entity\Asset;
use App\Entity\Project;
use App\Repository\AssetRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

/**
 * Asset files under the project folder, one Asset row per file.
 * Port of omega-api-cs AssetService, plus raw content replacement.
 */
class AssetService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly AssetRepository $assets,
        private readonly StoragePaths $paths,
    ) {
    }

    /** @return Asset[] */
    public function listFor(Project $project): array
    {
        return $this->assets->findByProject($project->getId());
    }

    public function find(Project $project, string $assetId): ?Asset
    {
        return $this->assets->findOwned($project->getId(), $assetId, $project->getOwnerId());
    }

    public function findOwned(string $projectId, string $assetId, string $ownerId): ?Asset
    {
        return $this->assets->findOwned($projectId, $assetId, $ownerId);
    }

    /**
     * Stores an uploaded file at $virtualPath. A folder path ("Textures",
     * "Textures/", "" or anything without an extension) means "put the file in
     * it". An asset already at that path is replaced, keeping its id.
     */
    public function upload(Project $project, string $virtualPath, string $assetType, string $sourceFile, string $filename, string $mimeType): Asset
    {
        $path = self::clean($virtualPath);
        if ($path === '' || str_ends_with($path, '/') || pathinfo($path, PATHINFO_EXTENSION) === '') {
            $folder = rtrim($path, '/');
            $path = $folder === '' ? $filename : $folder.'/'.$filename;
        }
        if (self::hasTraversal($path) || self::hasTraversal($filename)) {
            throw new BadRequestHttpException('Path traversal detected.');
        }

        $projectDir = $this->projectDir($project);
        $target = $this->resolveInside($projectDir, $path, 'Attempted unauthorized directory access.');

        $size = filesize($sourceFile);
        $sha = hash_file('sha256', $sourceFile);

        $asset = $this->assets->findByPath($project->getId(), $path);
        if ($asset === null) {
            $asset = new Asset($project, $path, $assetType, $mimeType);
            $asset->setFilename($filename);
            $this->em->persist($asset);
        } else {
            $asset->setFilename($filename);
            $asset->setMimeType($mimeType);
            $asset->touch();
        }
        $asset->setContentInfo($size, $sha);

        Files::moveInto($sourceFile, $target);
        $this->em->flush();

        return $asset;
    }

    public function filePath(Asset $asset): string
    {
        return $this->projectDir($asset->getProject()).'/'.$asset->getVirtualPath();
    }

    /** Moves (virtualPath) and/or retypes (assetType) an asset. */
    public function update(Asset $asset, ?string $virtualPath, ?string $assetType): Asset
    {
        $projectDir = $this->projectDir($asset->getProject());

        if ($virtualPath !== null) {
            $newPath = self::clean($virtualPath);
            if ($newPath !== $asset->getVirtualPath()) {
                if (self::hasTraversal($newPath) || $newPath === '') {
                    throw new BadRequestHttpException('Path traversal detected.');
                }
                $newFile = $this->resolveInside($projectDir, $newPath, 'Unauthorized directory destination.');
                $oldFile = $projectDir.'/'.$asset->getVirtualPath();

                if (is_file($oldFile)) {
                    Files::ensureDir(dirname($newFile));
                    rename($oldFile, $newFile);
                    Files::removeEmptyParents(dirname($oldFile), $projectDir);
                }
                $asset->moveTo($newPath);
            }
        }

        if ($assetType !== null && $assetType !== '') {
            $asset->setAssetType($assetType);
        }

        $asset->touch();
        $this->em->flush();

        return $asset;
    }

    public function writeText(Asset $asset, string $text): Asset
    {
        $tmp = tempnam(sys_get_temp_dir(), 'omega-text-');
        file_put_contents($tmp, $text);

        return $this->replaceContent($asset, $tmp);
    }

    /** Replaces the file's bytes, keeping its path, name and type. */
    public function replaceContent(Asset $asset, string $sourceFile, ?string $mimeType = null): Asset
    {
        $asset->setContentInfo(filesize($sourceFile), hash_file('sha256', $sourceFile));
        if ($mimeType !== null && $mimeType !== '' && $mimeType !== 'application/octet-stream') {
            $asset->setMimeType($mimeType);
        }
        Files::moveInto($sourceFile, $this->filePath($asset));
        $asset->touch();
        $this->em->flush();

        return $asset;
    }

    public function delete(Asset $asset): void
    {
        $projectDir = $this->projectDir($asset->getProject());
        $file = $projectDir.'/'.$asset->getVirtualPath();
        if (is_file($file)) {
            unlink($file);
            Files::removeEmptyParents(dirname($file), $projectDir);
        }

        $this->em->remove($asset);
        $this->em->flush();
    }

    private function projectDir(Project $project): string
    {
        return $this->paths->projectDir($project->getOwnerId(), $project->getId());
    }

    private static function clean(string $path): string
    {
        return str_replace('\\', '/', ltrim($path, '/\\'));
    }

    private static function hasTraversal(string $path): bool
    {
        return str_contains($path, '..') || str_contains($path, "\0");
    }

    /** Joins and normalises the path, refusing anything that ends up outside $root. */
    private function resolveInside(string $root, string $relative, string $message): string
    {
        $parts = [];
        foreach (explode('/', $relative) as $segment) {
            if ($segment === '' || $segment === '.') {
                continue;
            }
            if ($segment === '..') {
                throw new AccessDeniedHttpException($message);
            }
            $parts[] = $segment;
        }
        if ($parts === []) {
            throw new AccessDeniedHttpException($message);
        }
        $target = $root.'/'.implode('/', $parts);

        // A symlink inside the project must not lead out of it either.
        $realRoot = realpath($root);
        $realParent = realpath(dirname($target));
        if ($realRoot !== false && $realParent !== false
            && $realParent !== $realRoot && !str_starts_with($realParent.'/', $realRoot.'/')) {
            throw new AccessDeniedHttpException($message);
        }

        return $target;
    }
}
