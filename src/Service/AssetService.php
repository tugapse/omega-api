<?php

namespace App\Service;

use App\Entity\Asset;
use App\Entity\AssetFolder;
use App\Entity\Project;
use App\Repository\AssetFolderRepository;
use App\Repository\AssetRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * Asset files under the project folder, one Asset row per file.
 * Uploads, moves, text and raw content replacement, a trash, explicit folders
 * and name conflict handling.
 *
 * Paths never overwrite each other by accident: uploads and moves take an
 * $onConflict of "fail" (409), "rename" ("x (1).png") or, for uploads only,
 * "replace" (keeps the existing asset's id).
 */
class AssetService
{
    /** Trashed files live under this folder of the project; users cannot use it. */
    public const TRASH = '.trash';

    public const CONFLICTS = ['fail', 'rename', 'replace'];
    public const MAX_VIRTUAL_PATH_LENGTH = 700;
    public const MAX_FILENAME_LENGTH = 255;
    public const MAX_PATH_DEPTH = 16;
    private const MAX_USAGES_FILE_BYTES = 10 * 1024 * 1024; // 10 MiB

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly AssetRepository $assets,
        private readonly AssetFolderRepository $folders,
        private readonly StoragePaths $paths,
        private readonly ThumbnailService $thumbnails,
        private readonly QuotaService $quotas,
    ) {
    }

    /** @return Asset[] live assets (not in the trash) */
    public function listFor(Project $project): array
    {
        return $this->assets->findByProject($project->getId());
    }

    /** @return Asset[] */
    public function listTrash(Project $project): array
    {
        return $this->assets->findTrashed($project->getId());
    }

    /** @return string[] explicit folder paths, sorted */
    public function folderPaths(Project $project): array
    {
        return array_map(fn (AssetFolder $f) => $f->getPath(), $this->folders->findByProject($project->getId()));
    }

    public function find(Project $project, string $assetId): ?Asset
    {
        return $this->assets->findOwned($project->getId(), $assetId, $project->getOwnerId());
    }

    public function findOwned(string $projectId, string $assetId, string $ownerId): ?Asset
    {
        return $this->assets->findOwned($projectId, $assetId, $ownerId);
    }

    /** True when the asset's file is on disk. */
    public function hasFile(Asset $asset): bool
    {
        return is_file($this->filePath($asset));
    }

    /**
     * Stores an uploaded file at $virtualPath. A folder path ("Textures",
     * "Textures/", "" or anything without an extension) means "put the file in
     * it". $assetType null or "" means: from the file extension.
     */
    public function upload(Project $project, string $virtualPath, ?string $assetType, string $sourceFile, string $filename, string $mimeType, string $onConflict = 'replace'): Asset
    {
        self::checkConflictMode($onConflict, true);
        if (self::hasTraversal($filename)) {
            throw new BadRequestHttpException('Path traversal detected.');
        }
        $path = self::clean($virtualPath);
        if ($path === '' || str_ends_with($path, '/') || pathinfo($path, PATHINFO_EXTENSION) === '') {
            $folder = rtrim($path, '/');
            $path = $folder === '' ? $filename : $folder.'/'.$filename;
        }
        $path = self::checkPath($path);

        $asset = $this->assets->findByPath($project->getId(), $path);
        if ($asset !== null && $onConflict === 'fail') {
            throw new ConflictHttpException("'$path' already exists.");
        }
        if ($asset !== null && $onConflict === 'rename') {
            $path = $this->freePath($project, $path);
            $asset = null;
        }

        $projectDir = $this->projectDir($project);
        $target = self::resolveInside($projectDir, $path, 'Attempted unauthorized directory access.');

        $size = (int) filesize($sourceFile);
        $this->quotas->assertAssetSizeAllowed($size);
        $previousSize = $asset !== null ? $asset->getSizeBytes() : 0;
        $this->quotas->assertCanStoreBytes($project->getOwnerId(), max(0, $size - $previousSize));

        $sha = hash_file('sha256', $sourceFile);
        $type = $assetType !== null && $assetType !== '' ? $assetType : AssetTypes::assetType($path);
        if (!AssetTypes::isValidAssetType($type)) {
            throw new BadRequestHttpException("Unknown asset type '$type'.");
        }
        $safeMime = AssetTypes::safeMimeType($path, $sourceFile);

        if ($asset === null) {
            $asset = new Asset($project, $path, $type, $safeMime);
            $this->em->persist($asset);
            $project->touch();
        } else {
            $asset->setMimeType($safeMime);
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

    /** Moves (virtualPath) and/or retypes (assetType) an asset. Never overwrites another asset. */
    public function update(Asset $asset, ?string $virtualPath, ?string $assetType, string $onConflict = 'fail'): Asset
    {
        self::checkConflictMode($onConflict, false);
        if ($asset->isTrashed()) {
            throw new BadRequestHttpException('Restore the asset from the trash first.');
        }
        $project = $asset->getProject();

        if ($virtualPath !== null) {
            $newPath = self::checkPath(self::clean($virtualPath));
            if ($newPath !== $asset->getVirtualPath()) {
                $other = $this->assets->findByPath($project->getId(), $newPath);
                if ($other !== null && $other->getId() !== $asset->getId()) {
                    if ($onConflict === 'fail') {
                        throw new ConflictHttpException("'$newPath' already exists.");
                    }
                    $newPath = $this->freePath($project, $newPath);
                }
                $this->moveFile($asset, $newPath);
                $asset->moveTo($newPath);
            }
        }

        if ($assetType !== null && $assetType !== '') {
            if (!AssetTypes::isValidAssetType($assetType)) {
                throw new BadRequestHttpException("Unknown asset type '$assetType'.");
            }
            $asset->setAssetType($assetType);
        }

        $asset->touch();
        $this->em->flush();

        return $asset;
    }

    public function writeText(Asset $asset, string $text): Asset
    {
        $tmp = tempnam(sys_get_temp_dir(), 'omega-text-');
        if ($tmp === false) {
            throw new \RuntimeException('Could not create temporary file.');
        }
        try {
            file_put_contents($tmp, $text);

            return $this->replaceContent($asset, $tmp);
        } finally {
            if (is_file($tmp)) {
                @unlink($tmp);
            }
        }
    }

    /** Replaces the file's bytes, keeping its path, name and type. */
    public function replaceContent(Asset $asset, string $sourceFile, ?string $mimeType = null): Asset
    {
        $size = (int) filesize($sourceFile);
        $this->quotas->assertAssetSizeAllowed($size);
        $this->quotas->assertCanStoreBytes($asset->getProject()->getOwnerId(), max(0, $size - $asset->getSizeBytes()));

        $asset->setContentInfo($size, hash_file('sha256', $sourceFile));
        $asset->setMimeType(AssetTypes::safeMimeType($asset->getVirtualPath(), $sourceFile));
        Files::moveInto($sourceFile, $this->filePath($asset));
        $asset->touch();
        $this->em->flush();

        return $asset;
    }

    /** Moves the asset to the project's trash (".trash/<id>/<filename>"). */
    public function trash(Asset $asset, bool $flush = true): void
    {
        if ($asset->isTrashed()) {
            return;
        }
        $trashPath = self::TRASH.'/'.$asset->getId().'/'.$asset->getFilename();
        $this->moveFile($asset, $trashPath, true);
        $asset->trash($trashPath);
        $asset->touch();
        if ($flush) {
            $this->em->flush();
        }
    }

    /** Takes an asset out of the trash, at its old path or "name (1).ext" when that is taken. */
    public function restore(Asset $asset): Asset
    {
        if (!$asset->isTrashed()) {
            return $asset;
        }
        $project = $asset->getProject();
        $path = $asset->getOriginalPath() ?? $asset->getFilename();
        if ($this->assets->findByPath($project->getId(), $path) !== null) {
            $path = $this->freePath($project, $path);
        }
        $this->moveFile($asset, $path);
        $asset->restoreTo($path);
        $asset->touch();
        $this->em->flush();

        return $asset;
    }

    /** Removes the asset's row and file for good. */
    public function delete(Asset $asset): void
    {
        $projectDir = $this->projectDir($asset->getProject());
        $file = $projectDir.'/'.$asset->getVirtualPath();
        if (is_file($file)) {
            unlink($file);
            Files::removeEmptyParents(dirname($file), $projectDir);
        }

        $asset->getProject()->touch();
        $this->thumbnails->remove($asset);
        $this->em->remove($asset);
        $this->em->flush();
    }

    /** Deletes everything in the trash; returns how many assets were removed. */
    public function emptyTrash(Project $project): int
    {
        $trashed = $this->listTrash($project);
        foreach ($trashed as $asset) {
            $this->thumbnails->remove($asset);
            $this->em->remove($asset);
        }
        Files::removeTree($this->projectDir($project).'/'.self::TRASH);
        $this->em->flush();

        return count($trashed);
    }

    /** Creates an empty folder. Its parents need no rows: paths imply them. */
    public function createFolder(Project $project, string $path): string
    {
        $path = self::checkPath(rtrim(self::clean($path), '/'));
        if ($this->assets->findByPath($project->getId(), $path) !== null) {
            throw new ConflictHttpException("A file named '$path' already exists.");
        }
        if ($this->folders->findByPath($project->getId(), $path) === null) {
            $this->em->persist(new AssetFolder($project, $path));
            $project->touch();
            $this->em->flush();
        }
        Files::ensureDir($this->resolveInside($this->projectDir($project), $path, 'Unauthorized directory destination.'));

        return $path;
    }

    /**
     * Renames or moves a folder with everything in it. Refuses when the
     * destination already exists, or is inside the folder itself.
     *
     * @return array{path: string, moved: int}
     */
    public function moveFolder(Project $project, string $from, string $to): array
    {
        $from = self::checkPath(rtrim(self::clean($from), '/'));
        $to = self::checkPath(rtrim(self::clean($to), '/'));
        if ($from === $to) {
            return ['path' => $to, 'moved' => 0];
        }
        if (str_starts_with($to.'/', $from.'/')) {
            throw new BadRequestHttpException('A folder cannot be moved into itself.');
        }
        $pid = $project->getId();
        $assets = $this->assets->findUnder($pid, $from);
        $folders = $this->folders->findUnder($pid, $from);
        if ($assets === [] && $folders === []) {
            throw new NotFoundHttpException("Folder '$from' not found.");
        }
        if ($this->folders->findByPath($pid, $to) !== null || $this->assets->findUnder($pid, $to) !== []
            || $this->assets->findByPath($pid, $to) !== null) {
            throw new ConflictHttpException("'$to' already exists.");
        }

        foreach ($assets as $asset) {
            $newPath = $to.substr($asset->getVirtualPath(), strlen($from));
            $this->moveFile($asset, $newPath, true);
            $asset->moveTo($newPath);
            $asset->touch();
        }
        foreach ($folders as $folder) {
            $folder->setPath($to.substr($folder->getPath(), strlen($from)));
        }
        // Files moved one by one above; empty folders exist on disk too, so
        // recreate them at their new place and drop what is left of the old tree.
        $projectDir = $this->projectDir($project);
        foreach ($folders as $folder) {
            Files::ensureDir($this->resolveInside($projectDir, $folder->getPath(), 'Unauthorized directory destination.'));
        }
        $oldDir = $projectDir.'/'.$from;
        Files::removeEmptyTree($oldDir);
        Files::removeEmptyParents(dirname($oldDir), $projectDir);
        $this->em->flush();

        return ['path' => $to, 'moved' => count($assets)];
    }

    /** Moves every file in the folder to the trash and forgets the folder. Returns the number trashed. */
    public function deleteFolder(Project $project, string $path): int
    {
        $path = self::checkPath(rtrim(self::clean($path), '/'));
        $pid = $project->getId();
        $assets = $this->assets->findUnder($pid, $path);
        $folders = $this->folders->findUnder($pid, $path);
        if ($assets === [] && $folders === []) {
            throw new NotFoundHttpException("Folder '$path' not found.");
        }
        foreach ($assets as $asset) {
            $this->trash($asset, false);
        }
        foreach ($folders as $folder) {
            $this->em->remove($folder);
        }
        $project->touch();
        $projectDir = $this->projectDir($project);
        if (is_dir($projectDir.'/'.$path)) {
            Files::removeTree($projectDir.'/'.$path);
        }
        Files::removeEmptyParents(dirname($projectDir.'/'.$path), $projectDir);
        $this->em->flush();

        return count($assets);
    }

    /**
     * Text assets (scenes, materials, prefabs, scripts…) that mention
     * "asset://<id>", i.e. that would break if the asset were deleted.
     *
     * @return Asset[]
     */
    public function usages(Asset $asset): array
    {
        $needle = 'asset://'.$asset->getId();
        $found = [];
        foreach ($this->listFor($asset->getProject()) as $other) {
            if ($other->getId() === $asset->getId() || !AssetTypes::isText($other->getVirtualPath())) {
                continue;
            }
            $file = $this->filePath($other);
            if (is_file($file) && (int) filesize($file) <= self::MAX_USAGES_FILE_BYTES && str_contains((string) file_get_contents($file), $needle)) {
                $found[] = $other;
            }
        }

        return $found;
    }

    /** $path when no asset has it, else "dir/name (1).ext"… */
    public function availablePath(Project $project, string $path): string
    {
        return $this->assets->findByPath($project->getId(), $path) === null ? $path : $this->freePath($project, $path);
    }

    /** "dir/name.ext" → the first of "dir/name (1).ext", "dir/name (2).ext"… that no asset uses. */
    private function freePath(Project $project, string $path): string
    {
        $dir = dirname($path);
        $prefix = $dir === '.' ? '' : $dir.'/';
        $ext = pathinfo($path, PATHINFO_EXTENSION);
        $base = pathinfo($path, PATHINFO_FILENAME);
        $base = preg_replace('/ \(\d+\)$/', '', $base) ?? $base;
        for ($i = 1; ; ++$i) {
            $candidate = $prefix.$base." ($i)".($ext !== '' ? '.'.$ext : '');
            if ($this->assets->findByPath($project->getId(), $candidate) === null) {
                return $candidate;
            }
        }
    }

    /**
     * Moves the asset's file on disk to $newPath (no-op when the file is
     * missing). Refuses to overwrite a file that is already there, unless
     * $internal (trash and folder moves, whose targets are known to be free).
     */
    private function moveFile(Asset $asset, string $newPath, bool $internal = false): void
    {
        $projectDir = $this->projectDir($asset->getProject());
        $oldFile = $projectDir.'/'.$asset->getVirtualPath();
        $newFile = $this->resolveInside($projectDir, $newPath, 'Unauthorized directory destination.');
        if (!is_file($oldFile)) {
            return;
        }
        if (!$internal && file_exists($newFile)) {
            throw new ConflictHttpException("'$newPath' already exists on disk.");
        }
        Files::ensureDir(dirname($newFile));
        rename($oldFile, $newFile);
        Files::removeEmptyParents(dirname($oldFile), $projectDir);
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

    /** Refuses traversal, empty segments, characters that cannot be in file names and the trash folder. */
    /** A virtual path as stored ("Textures/a.png"), checked; throws 400 when it is not acceptable. */
    public static function validPath(string $path): string
    {
        return self::checkPath(trim(self::clean($path), '/'));
    }

    private static function checkPath(string $path): string
    {
        if (self::hasTraversal($path)) {
            throw new BadRequestHttpException('Path traversal detected.');
        }
        if (mb_strlen($path) > self::MAX_VIRTUAL_PATH_LENGTH) {
            throw new BadRequestHttpException('Virtual path exceeds maximum length.');
        }
        $segments = explode('/', $path);
        if (count($segments) > self::MAX_PATH_DEPTH) {
            throw new BadRequestHttpException('Folder depth exceeds maximum allowed.');
        }
        foreach ($segments as $segment) {
            if (trim($segment) === '' || $segment === '.' || preg_match('/[<>:"|?*\x00-\x1F]/', $segment)) {
                throw new BadRequestHttpException("Invalid name in '$path'.");
            }
            if (mb_strlen($segment) > self::MAX_FILENAME_LENGTH) {
                throw new BadRequestHttpException('File or folder name exceeds maximum length.');
            }
        }
        foreach ([self::TRASH, ThumbnailService::DIR] as $reserved) {
            if (strcasecmp($segments[0], $reserved) === 0) {
                throw new BadRequestHttpException("'$reserved' is reserved.");
            }
        }

        return $path;
    }

    private static function checkConflictMode(string $mode, bool $allowReplace): void
    {
        if (!in_array($mode, self::CONFLICTS, true) || (!$allowReplace && $mode === 'replace')) {
            throw new BadRequestHttpException("Unknown conflict mode '$mode'.");
        }
    }

    /** Joins and normalises the path, refusing anything that ends up outside $root. */
    public static function resolveInside(string $root, string $relative, string $message = 'Attempted unauthorized directory access.'): string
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

        // A symlink inside the project must not lead out of it, even when deeper subdirectories do not exist yet.
        $realRoot = realpath($root);
        if ($realRoot !== false) {
            $probe = dirname($target);
            while ($probe !== '' && $probe !== DIRECTORY_SEPARATOR && !file_exists($probe)) {
                $parent = dirname($probe);
                if ($parent === $probe) {
                    break;
                }
                $probe = $parent;
            }
            $realParent = realpath($probe);
            if ($realParent !== false && $realParent !== $realRoot && !str_starts_with($realParent.'/', $realRoot.'/')) {
                throw new AccessDeniedHttpException($message);
            }
        }

        return $target;
    }
}
