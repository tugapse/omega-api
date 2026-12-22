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
    /** Limits for imported zips (measured on actual decompressed bytes). */
    public const MAX_IMPORT_BYTES = 250 * 1024 * 1024; // 250 MiB
    public const MAX_SINGLE_FILE_BYTES = 50 * 1024 * 1024; // 50 MiB
    public const MAX_MANIFEST_BYTES = 2 * 1024 * 1024; // 2 MiB
    public const MAX_TEXT_REWRITE_BYTES = 10 * 1024 * 1024; // 10 MiB
    public const MAX_IMPORT_FILES = 5000;

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly ProjectService $projects,
        private readonly AssetService $assets,
        private readonly ThumbnailService $thumbnails,
        private readonly StoragePaths $paths,
        private readonly QuotaService $quotas,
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
                'writeTo' => function (string $target, ?callable $rewriteText) use ($path): ?array {
                    if (!is_file($path)) {
                        return null;
                    }
                    if ($rewriteText !== null && (int) filesize($path) <= self::MAX_TEXT_REWRITE_BYTES) {
                        $bytes = $rewriteText((string) file_get_contents($path));
                        Files::ensureDir(dirname($target));
                        if (file_put_contents($target, $bytes) === false) {
                            throw new \RuntimeException("Could not write '$target'.");
                        }

                        return ['size' => strlen($bytes), 'sha256' => hash('sha256', $bytes)];
                    }
                    Files::ensureDir(dirname($target));
                    if (!copy($path, $target)) {
                        throw new \RuntimeException("Could not write '$target'.");
                    }

                    return ['size' => (int) filesize($target), 'sha256' => (string) hash_file('sha256', $target)];
                },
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
            $manifestBytes = self::readZipEntryBounded($zip, 'manifest.json', self::MAX_MANIFEST_BYTES);
            $manifest = $manifestBytes !== null ? json_decode($manifestBytes, true) : null;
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

            // Quick header-level pre-check (real byte counting is enforced during streaming below).
            $declaredTotal = 0;
            for ($i = 0; $i < $zip->numFiles; ++$i) {
                $declaredTotal += (int) ($zip->statIndex($i)['size'] ?? 0);
            }
            if ($declaredTotal > self::MAX_IMPORT_BYTES) {
                throw new BadRequestHttpException('The project is too large to import.');
            }

            $remainingTotal = self::MAX_IMPORT_BYTES;
            $files = [];
            foreach ($entries as $entry) {
                if (!is_array($entry) || !is_string($entry['path'] ?? null) || !is_string($entry['id'] ?? null)) {
                    throw new BadRequestHttpException('manifest.json lists an invalid file.');
                }
                $path = AssetService::validPath($entry['path']);
                $thumb = null;
                if (isset($entry['thumbnail'])) {
                    if (!is_string($entry['thumbnail']) || !self::isValidThumbnailEntry($entry['thumbnail'])) {
                        throw new BadRequestHttpException('manifest.json lists an invalid thumbnail path.');
                    }
                    $thumb = $entry['thumbnail'];
                }
                $rawType = is_string($entry['type'] ?? null) ? $entry['type'] : '';
                $type = AssetTypes::isValidAssetType($rawType) ? $rawType : AssetTypes::assetType($path);

                $files[] = [
                    'id' => $entry['id'],
                    'path' => $path,
                    'type' => $type,
                    'writeTo' => function (string $target, ?callable $rewriteText) use ($zip, $path, &$remainingTotal): ?array {
                        return self::extractZipEntry($zip, 'files/'.$path, $target, $rewriteText, $remainingTotal);
                    },
                    'thumbnail' => $thumb === null ? null : function () use ($zip, $thumb): ?string {
                        return self::readZipEntryBounded($zip, $thumb, ThumbnailService::MAX_BYTES);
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
     * @param list<array{id: string, path: string, type: string, writeTo: callable, thumbnail: ?callable}> $files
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
            $importedBytes = 0;
            foreach ($files as $file) {
                $key = strtolower($file['path']);
                if (isset($seen[$key])) {
                    continue;
                }
                $target = AssetService::resolveInside($dir, $file['path'], 'Attempted unauthorized directory access.');
                $rewrite = AssetTypes::isText($file['path'])
                    ? static fn (string $text): string => AssetUris::replace($text, static fn (string $id, string $slashes) => 'asset:'.$slashes.($ids[$id] ?? $ids[strtolower($id)] ?? $id))
                    : null;

                $written = ($file['writeTo'])($target, $rewrite);
                if ($written === null) {
                    continue;
                }
                $seen[$key] = true;
                $this->quotas->assertAssetSizeAllowed($written['size']);
                $importedBytes += $written['size'];
                $this->quotas->assertCanStoreBytes($owner->getId(), $importedBytes);

                $mime = AssetTypes::safeMimeType($file['path'], $target);
                $asset = new Asset($project, $file['path'], $file['type'], $mime, $ids[$file['id']]);
                $asset->setContentInfo($written['size'], $written['sha256']);
                $this->em->persist($asset);

                if ($file['thumbnail'] !== null && ThumbnailService::supports($asset)) {
                    try {
                        $picture = ($file['thumbnail'])();
                        if ($picture !== null) {
                            $this->thumbnails->save($asset, $picture);
                        }
                    } catch (BadRequestHttpException) {
                        // A broken picture is not worth failing the copy for.
                    }
                }
            }
            foreach (array_unique($folders) as $folder) {
                $path = AssetService::validPath($folder);
                $this->em->persist(new AssetFolder($project, $path));
                Files::ensureDir(AssetService::resolveInside($dir, $path, 'Unauthorized directory destination.'));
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

    private static function isValidThumbnailEntry(string $entry): bool
    {
        return str_starts_with($entry, 'thumbnails/')
            && !str_contains($entry, '..')
            && !str_contains($entry, "\0")
            && !str_contains($entry, '\\');
    }

    /** Reads a zip entry into memory up to $maxBytes using streaming to defeat zip bombs. */
    private static function readZipEntryBounded(\ZipArchive $zip, string $entryName, int $maxBytes): ?string
    {
        $stream = $zip->getStream($entryName);
        if ($stream === false) {
            return null;
        }
        try {
            $buffer = '';
            $total = 0;
            while (!feof($stream)) {
                $chunk = fread($stream, 65536);
                if ($chunk === false) {
                    throw new BadRequestHttpException("Failed to read '$entryName' from zip.");
                }
                $total += strlen($chunk);
                if ($total > $maxBytes) {
                    throw new BadRequestHttpException("Zip entry '$entryName' exceeds the maximum allowed size.");
                }
                $buffer .= $chunk;
            }

            return $buffer;
        } finally {
            fclose($stream);
        }
    }

    /**
     * Streams a zip entry to $target while enforcing per-file and total uncompressed byte limits.
     *
     * @return array{size: int, sha256: string}|null
     */
    private static function extractZipEntry(
        \ZipArchive $zip,
        string $entryName,
        string $target,
        ?callable $rewriteText,
        int &$remainingTotal,
    ): ?array {
        $stream = $zip->getStream($entryName);
        if ($stream === false) {
            return null;
        }

        Files::ensureDir(dirname($target));
        $stat = $zip->statName($entryName);
        $canRewriteInMemory = $rewriteText !== null && is_array($stat) && ((int) ($stat['size'] ?? 0)) <= self::MAX_TEXT_REWRITE_BYTES;

        try {
            if ($canRewriteInMemory) {
                $buffer = '';
                $size = 0;
                $limit = min(self::MAX_TEXT_REWRITE_BYTES, self::MAX_SINGLE_FILE_BYTES, $remainingTotal);
                while (!feof($stream)) {
                    $chunk = fread($stream, 65536);
                    if ($chunk === false) {
                        throw new BadRequestHttpException("Failed to read '$entryName' from zip.");
                    }
                    $size += strlen($chunk);
                    if ($size > $limit) {
                        throw new BadRequestHttpException('The project is too large to import.');
                    }
                    $buffer .= $chunk;
                }
                $remainingTotal -= $size;
                $rewritten = $rewriteText($buffer);
                if (file_put_contents($target, $rewritten) === false) {
                    throw new \RuntimeException("Could not write '$target'.");
                }

                return ['size' => strlen($rewritten), 'sha256' => hash('sha256', $rewritten)];
            }

            $out = fopen($target, 'wb');
            if ($out === false) {
                throw new \RuntimeException("Could not write '$target'.");
            }
            $hasher = hash_init('sha256');
            $size = 0;
            try {
                while (!feof($stream)) {
                    $chunk = fread($stream, 65536);
                    if ($chunk === false) {
                        throw new BadRequestHttpException("Failed to read '$entryName' from zip.");
                    }
                    $len = strlen($chunk);
                    if ($len === 0) {
                        continue;
                    }
                    $size += $len;
                    if ($size > self::MAX_SINGLE_FILE_BYTES || $size > $remainingTotal) {
                        throw new BadRequestHttpException('The project is too large to import.');
                    }
                    if (fwrite($out, $chunk) === false) {
                        throw new \RuntimeException("Could not write '$target'.");
                    }
                    hash_update($hasher, $chunk);
                }
            } finally {
                fclose($out);
            }
            $remainingTotal -= $size;

            return ['size' => $size, 'sha256' => hash_final($hasher)];
        } finally {
            fclose($stream);
        }
    }

    private function owner(Project $project): User
    {
        return $this->em->getRepository(User::class)->find($project->getOwnerId()) ?? throw new \RuntimeException('The project has no owner.');
    }
}
