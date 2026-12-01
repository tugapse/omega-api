<?php

namespace App\Service;

use App\Entity\Asset;
use App\Entity\AssetFolder;
use App\Entity\Project;
use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\Uid\Uuid;

/**
 * Copies a project's content into a new project: duplicate, export as a zip,
 * import a zip. Every asset gets a new id and the `asset://<id>` references
 * in text files (scenes, prefabs, materials…) follow, so the copy only points
 * at its own files. The trash is not copied.
 */
class ProjectTransferService
{
    public const FORMAT = 'omega-project';
    public const VERSION = 1;
    /** Limits for imported zips (uncompressed). */
    public const MAX_IMPORT_BYTES = 1024 * 1024 * 1024;
    public const MAX_IMPORT_FILES = 10000;

    /** `asset://<id>`, also with JSON-escaped slashes (`asset:\/\/<id>`). */
    private const ASSET_URI = '#asset:(//|\\\\/\\\\/)([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})#';

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly ProjectService $projects,
        private readonly AssetService $assets,
        private readonly ThumbnailService $thumbnails,
        private readonly StoragePaths $paths,
    ) {
    }

    /** A copy of the project (files, folders, thumbnails, settings) named `$name`. */
    public function duplicate(Project $source, string $name): Project
    {
        $files = [];
        foreach ($this->assets->listFor($source) as $asset) {
            $path = $this->assets->filePath($asset);
            $thumb = $this->thumbnails->path($asset);
            $files[] = [
                'id' => $asset->getId(),
                'path' => $asset->getVirtualPath(),
                'type' => $asset->getAssetType(),
                'mime' => $asset->getMimeType(),
                'read' => fn () => is_file($path) ? (string) file_get_contents($path) : null,
                'thumbnail' => $thumb === null ? null : fn () => (string) file_get_contents($thumb),
            ];
        }
        $settings = $source->getSettings();

        return $this->build(
            $this->owner($source),
            $name,
            $source->getDescription(),
            $settings,
            $files,
            $this->assets->folderPaths($source),
        );
    }

    /** Writes the project as a zip (manifest.json, files/, thumbnails/); returns the temporary file. */
    public function export(Project $project): string
    {
        $zipPath = tempnam(sys_get_temp_dir(), 'omega-export');
        $zip = new \ZipArchive();
        if ($zip->open($zipPath, \ZipArchive::OVERWRITE) !== true) {
            throw new \RuntimeException('Could not create the zip.');
        }
        $manifestAssets = [];
        foreach ($this->assets->listFor($project) as $asset) {
            $file = $this->assets->filePath($asset);
            if (!is_file($file)) {
                continue;
            }
            $zip->addFile($file, 'files/'.$asset->getVirtualPath());
            $entry = ['id' => $asset->getId(), 'path' => $asset->getVirtualPath(), 'type' => $asset->getAssetType(), 'mime' => $asset->getMimeType()];
            if (($thumb = $this->thumbnails->path($asset)) !== null) {
                $entry['thumbnail'] = 'thumbnails/'.basename($thumb);
                $zip->addFile($thumb, $entry['thumbnail']);
            }
            $manifestAssets[] = $entry;
        }
        $manifest = [
            'format' => self::FORMAT,
            'version' => self::VERSION,
            'name' => $project->getName(),
            'description' => $project->getDescription(),
            'settings' => $project->getSettings(),
            'assets' => $manifestAssets,
            'folders' => $this->assets->folderPaths($project),
        ];
        $zip->addFromString('manifest.json', json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
        $zip->close();

        return $zipPath;
    }

    /** A new project from a zip made by export(); `$name` replaces the one in the zip. */
    public function import(User $owner, string $zipPath, ?string $name): Project
    {
        $zip = new \ZipArchive();
        if ($zip->open($zipPath, \ZipArchive::RDONLY) !== true) {
            throw new BadRequestHttpException('The file is not a zip.');
        }
        try {
            $manifest = json_decode((string) $zip->getFromName('manifest.json'), true);
            if (!is_array($manifest) || ($manifest['format'] ?? null) !== self::FORMAT) {
                throw new BadRequestHttpException('The zip is not an exported Omega project (no manifest.json).');
            }
            if ((int) ($manifest['version'] ?? 0) > self::VERSION) {
                throw new BadRequestHttpException('The project was exported by a newer version of Omega.');
            }
            $entries = is_array($manifest['assets'] ?? null) ? $manifest['assets'] : [];
            if (count($entries) > self::MAX_IMPORT_FILES) {
                throw new BadRequestHttpException('The project has too many files.');
            }
            $total = 0;
            for ($i = 0; $i < $zip->numFiles; ++$i) {
                $total += (int) ($zip->statIndex($i)['size'] ?? 0);
            }
            if ($total > self::MAX_IMPORT_BYTES) {
                throw new BadRequestHttpException('The project is too large to import.');
            }

            $files = [];
            foreach ($entries as $entry) {
                if (!is_array($entry) || !is_string($entry['path'] ?? null) || !is_string($entry['id'] ?? null)) {
                    throw new BadRequestHttpException('manifest.json lists an invalid file.');
                }
                $path = AssetService::validPath($entry['path']);
                $thumb = is_string($entry['thumbnail'] ?? null) ? $entry['thumbnail'] : null;
                $files[] = [
                    'id' => $entry['id'],
                    'path' => $path,
                    'type' => is_string($entry['type'] ?? null) ? $entry['type'] : AssetTypes::assetType($path),
                    'mime' => is_string($entry['mime'] ?? null) ? $entry['mime'] : AssetTypes::mimeType($path),
                    'read' => function () use ($zip, $path) {
                        $bytes = $zip->getFromName('files/'.$path);

                        return $bytes === false ? null : $bytes;
                    },
                    'thumbnail' => $thumb === null ? null : function () use ($zip, $thumb) {
                        $bytes = $zip->getFromName($thumb);

                        return $bytes === false ? null : $bytes;
                    },
                ];
            }
            $folders = array_values(array_filter($manifest['folders'] ?? [], 'is_string'));
            $settings = is_array($manifest['settings'] ?? null) ? $manifest['settings'] : [];
            $projectName = trim((string) ($name ?? $manifest['name'] ?? 'Imported project'));

            return $this->build(
                $owner,
                $projectName === '' ? 'Imported project' : mb_substr($projectName, 0, 100),
                is_string($manifest['description'] ?? null) ? mb_substr($manifest['description'], 0, 500) : null,
                $settings,
                $files,
                $folders,
            );
        } finally {
            $zip->close();
        }
    }

    /**
     * Creates the project and fills it. On any failure the new project is
     * removed again, so a half copy is never left behind.
     *
     * @param array{environment?: string, version?: string, startScene?: ?string} $settings
     * @param list<array{id: string, path: string, type: string, mime: string, read: callable, thumbnail: ?callable}> $files
     * @param string[] $folders
     */
    private function build(User $owner, string $name, ?string $description, array $settings, array $files, array $folders): Project
    {
        $version = is_string($settings['version'] ?? null) && preg_match('/^\d+\.\d+\.\d+$/', $settings['version']) ? $settings['version'] : '1.0.0';
        $environment = in_array($settings['environment'] ?? null, ['development', 'staging', 'production'], true) ? $settings['environment'] : 'development';
        $project = $this->projects->create($owner, $name, $description, $environment, $version, null);

        try {
            $dir = $this->paths->projectDir($owner->getId(), $project->getId());
            $ids = [];
            foreach ($files as $file) {
                $ids[$file['id']] = Uuid::v4()->toRfc4122();
            }
            $seen = [];
            foreach ($files as $file) {
                $bytes = ($file['read'])();
                $key = strtolower($file['path']);
                if ($bytes === null || isset($seen[$key])) {
                    continue;
                }
                $seen[$key] = true;
                if (AssetTypes::isText($file['path'])) {
                    $bytes = preg_replace_callback(self::ASSET_URI, fn (array $m) => 'asset:'.$m[1].($ids[$m[2]] ?? $ids[strtolower($m[2])] ?? $m[2]), $bytes);
                }
                $target = $dir.'/'.$file['path'];
                Files::ensureDir(dirname($target));
                if (file_put_contents($target, $bytes) === false) {
                    throw new \RuntimeException("Could not write '{$file['path']}'.");
                }
                $asset = new Asset($project, $file['path'], $file['type'], $file['mime'], $ids[$file['id']]);
                $asset->setContentInfo(strlen($bytes), hash('sha256', $bytes));
                $this->em->persist($asset);

                if ($file['thumbnail'] !== null && ThumbnailService::supports($asset) && ($picture = ($file['thumbnail'])()) !== null) {
                    try {
                        $this->thumbnails->save($asset, $picture);
                    } catch (BadRequestHttpException) {
                        // A broken picture is not worth failing the copy for.
                    }
                }
            }
            foreach (array_unique($folders) as $folder) {
                $path = AssetService::validPath($folder);
                $this->em->persist(new AssetFolder($project, $path));
                Files::ensureDir($dir.'/'.$path);
            }
            $start = $settings['startScene'] ?? null;
            if (is_string($start) && isset($ids[$start])) {
                $project->setStartScene($ids[$start]);
            }
            $this->em->flush();
        } catch (\Throwable $e) {
            $this->em->clear();
            $fresh = $this->projects->find($owner, $project->getId());
            if ($fresh !== null) {
                $this->projects->delete($fresh);
            } else {
                Files::removeTree($this->paths->projectDir($owner->getId(), $project->getId()));
            }
            throw $e;
        }

        return $project;
    }

    private function owner(Project $project): User
    {
        return $this->em->getRepository(User::class)->find($project->getOwnerId()) ?? throw new \RuntimeException('The project has no owner.');
    }
}
