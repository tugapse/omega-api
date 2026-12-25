<?php

namespace App\Service;

use App\Entity\Asset;
use App\Entity\Project;
use App\Util\Timestamp;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

/**
 * Small pictures of scenes, prefabs and shader graphs, taken by the editor when it saves
 * them. Kept in the project's `.thumbnails/<asset id>.<ext>`: they are not
 * assets (no rows, not in the explorer, not in the stats).
 */
class ThumbnailService
{
    public const DIR = '.thumbnails';
    public const MAX_BYTES = 512 * 1024;
    /** Asset types that have thumbnails. */
    public const TYPES = ['scene', 'prefab', 'shadergraph'];
    public const MIMES = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];

    public function __construct(private readonly StoragePaths $paths)
    {
    }

    public static function supports(Asset $asset): bool
    {
        return in_array($asset->getAssetType(), self::TYPES, true);
    }

    /** Stores the picture (JPEG, PNG or WebP, up to 512 KB), replacing the old one. */
    public function save(Asset $asset, string $bytes): void
    {
        if (!self::supports($asset)) {
            throw new BadRequestHttpException('Only scenes, prefabs and shader graphs have thumbnails.');
        }
        $ext = self::checkedExtension($bytes);

        $dir = $this->dir($asset->getProject());
        Files::ensureDir($dir);
        $this->remove($asset);
        $tmp = $dir.'/.'.$asset->getId().'.tmp';
        file_put_contents($tmp, $bytes);
        rename($tmp, $dir.'/'.$asset->getId().'.'.$ext);
    }

    /** The file extension for a picture; throws 400 when it is too large or not a JPEG, PNG or WebP. */
    public static function checkedExtension(string $bytes): string
    {
        if ($bytes === '' || strlen($bytes) > self::MAX_BYTES) {
            throw new BadRequestHttpException('A thumbnail is an image of at most 512 KB.');
        }
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($bytes);

        return self::MIMES[$mime] ?? throw new BadRequestHttpException('A thumbnail must be a JPEG, PNG or WebP image.');
    }

    /** The picture's file, or null. */
    public function path(Asset $asset): ?string
    {
        return $this->pathFor($asset->getProject(), $asset->getId());
    }

    /** When the picture was taken, or null when there is none. */
    public function updatedAt(Asset $asset): ?string
    {
        $path = $this->path($asset);

        return $path === null ? null : Timestamp::fromUnix((int) filemtime($path));
    }

    public function remove(Asset $asset): void
    {
        foreach (self::MIMES as $ext) {
            $file = $this->dir($asset->getProject()).'/'.$asset->getId().'.'.$ext;
            if (is_file($file)) {
                unlink($file);
            }
        }
    }

    public static function mimeOf(string $path): string
    {
        return array_search(strtolower(pathinfo($path, PATHINFO_EXTENSION)), self::MIMES, true) ?: 'application/octet-stream';
    }

    /**
     * The project's picture: its start scene's, else its last opened
     * scene's, else the newest one of a scene still in the project.
     *
     * @param array<string, bool> $liveScenes ids of the project's scenes not in the trash
     * @return array{assetId: string, updatedAt: string, path: string}|null
     */
    public function forProject(Project $project, array $liveScenes): ?array
    {
        $dir = $this->dir($project);
        if (!is_dir($dir)) {
            return null;
        }
        $settings = $project->getSettings();
        foreach ([$settings['startScene'], $project->getLastSceneId()] as $preferred) {
            if ($preferred !== null && isset($liveScenes[$preferred]) && ($path = $this->pathFor($project, $preferred)) !== null) {
                return ['assetId' => $preferred, 'updatedAt' => Timestamp::fromUnix((int) filemtime($path)), 'path' => $path];
            }
        }
        $best = null;
        foreach (scandir($dir) as $file) {
            $id = pathinfo($file, PATHINFO_FILENAME);
            if ($file[0] === '.' || !isset($liveScenes[$id])) {
                continue;
            }
            $time = (int) filemtime($dir.'/'.$file);
            if ($best === null || $time > $best[1]) {
                $best = [$id, $time, $dir.'/'.$file];
            }
        }

        return $best === null ? null : ['assetId' => $best[0], 'updatedAt' => Timestamp::fromUnix($best[1]), 'path' => $best[2]];
    }

    private function pathFor(Project $project, string $assetId): ?string
    {
        foreach (self::MIMES as $ext) {
            $file = $this->dir($project).'/'.$assetId.'.'.$ext;
            if (is_file($file)) {
                return $file;
            }
        }

        return null;
    }

    private function dir(Project $project): string
    {
        return $this->paths->projectDir($project->getOwnerId(), $project->getId()).'/'.self::DIR;
    }
}
