<?php

namespace App\Service;

/**
 * Writes a project's files as a template (templates/projects/<id>/).
 * `asset://<id>` references become `project://<path>`, the start scene's
 * thumbnail becomes the preview, and what is already in the template outside
 * Files/ (its tests) stays.
 */
class ProjectTemplateWriter
{
    /** Compiled scripts: the editor compiles them when the project opens. */
    private const SKIPPED = ['Build/scripts.js'];

    /** How many problems the error names. */
    private const LISTED = 10;

    public function __construct(private readonly ProjectTemplateService $templates)
    {
    }

    /**
     * Everything is read and checked before anything is written.
     *
     * @param list<array{id: string, path: string, read: callable(): ?string}> $assets the project's files; `read` gives null when the file is gone
     * @param array{name: string, description: ?string, startScene: ?string, thumbnail: callable(string): ?string, category?: string, dimension?: ?string} $project its start scene by asset id, how to get a scene's picture, and what template.json says when it is new
     * @param array{name?: string, description?: string, order?: int, category?: string, dimension?: string} $meta what to change in template.json
     * @param bool $allowMissing write it even when files refer to assets the project no longer has (those stay as they are)
     * @param bool $custom with the templates imported in the backoffice, not with the API's own
     * @return array{dir: string, files: int, bytes: int, startScene: ?string, preview: bool, missing: string[]}
     */
    public function write(string $templateId, array $assets, array $project, array $meta = [], bool $allowMissing = false, bool $custom = false): array
    {
        $dir = $this->templates->directory($templateId, $custom);
        $assets = array_values(array_filter($assets, static fn (array $a) => !in_array($a['path'], self::SKIPPED, true)));
        [$files, $missing] = $this->contents($assets);
        if ($missing !== [] && !$allowMissing) {
            $more = count($missing) - self::LISTED;
            throw new \DomainException("The project is not complete:\n- ".implode("\n- ", array_slice($missing, 0, self::LISTED)).($more > 0 ? "\nand $more more." : ''));
        }
        $startScene = $this->startScene($project['startScene'], $assets);
        $preview = $startScene === null ? null : ($project['thumbnail'])($startScene['id']);

        $bytes = $this->writeFiles($dir, $files);
        $this->writeMeta($dir.'/template.json', [
            'name' => $project['name'],
            'description' => $project['description'],
            'order' => 0,
            'category' => $project['category'] ?? null,
            'dimension' => $project['dimension'] ?? null,
        ], $startScene['path'] ?? null, $meta);

        return [
            'dir' => $dir,
            'files' => count($files),
            'bytes' => $bytes,
            'startScene' => $startScene['path'] ?? null,
            'preview' => $this->writePreview($dir.'/preview.jpg', $preview),
            'missing' => $missing,
        ];
    }

    /**
     * @param list<array{id: string, path: string, read: callable(): ?string}> $assets
     * @return array{array<string, callable(): ?string>, string[]} how to get the files' bytes by virtual path, with project:// references, and what is missing
     */
    private function contents(array $assets): array
    {
        $paths = [];
        foreach ($assets as $asset) {
            $paths[strtolower($asset['id'])] = $asset['path'];
        }
        $files = [];
        $missing = [];
        foreach ($assets as $asset) {
            $path = $asset['path'];
            $bytes = ($asset['read'])();
            if ($bytes === null) {
                $missing[] = "'$path' has no file in the storage";
                continue;
            }
            if (AssetTypes::isText($path)) {
                $bytes = AssetUris::replace($bytes, function (string $id, string $slashes, string $uri) use ($paths, $path, &$missing) {
                    $target = $paths[strtolower($id)] ?? null;
                    if ($target === null) {
                        $missing[] = "'$path' refers to $uri, which is not in the project";
                    }

                    return $target === null ? $uri : ProjectUris::of($target);
                });
            }
            // Only the text stays in memory: a project's models and pictures together may not fit.
            $files[$path] = AssetTypes::isText($path) ? static fn (): string => $bytes : $asset['read'];
            unset($bytes);
        }
        ksort($files);

        return [$files, array_values(array_unique($missing))];
    }

    /**
     * Writes the files beside the ones there are, which they replace only when all is written.
     *
     * @param array<string, callable(): ?string> $files
     * @return int how many bytes
     */
    private function writeFiles(string $dir, array $files): int
    {
        $new = $dir.'/Files.new';
        Files::removeTree($new);
        $total = 0;
        try {
            Files::ensureDir($new);
            foreach ($files as $path => $read) {
                $bytes = (string) $read();
                $this->put($new.'/'.$path, $bytes);
                $total += strlen($bytes);
            }
            Files::removeTree($dir.'/Files');
            if (!rename($new, $dir.'/Files')) {
                throw new \RuntimeException("Could not write '$dir/Files'.");
            }
        } finally {
            Files::removeTree($new);
        }

        return $total;
    }

    /** The project's start scene, or its only scene. */
    private function startScene(?string $startScene, array $assets): ?array
    {
        $scenes = array_values(array_filter($assets, static fn (array $a) => AssetTypes::assetType($a['path']) === 'scene'));
        foreach ($scenes as $scene) {
            if ($startScene !== null && strcasecmp($scene['id'], $startScene) === 0) {
                return $scene;
            }
        }

        return count($scenes) === 1 ? $scenes[0] : null;
    }

    private function writeMeta(string $file, array $defaults, ?string $startScene, array $meta): void
    {
        $before = is_file($file) ? (json_decode((string) file_get_contents($file), true) ?: []) : [];
        $json = array_filter([...$defaults, ...$before, ...$meta, 'startScene' => $startScene], static fn ($value) => $value !== null);
        $this->put($file, json_encode($json, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n");
    }

    /** The start scene's picture, when it is a JPEG; else the preview that was there stays. */
    private function writePreview(string $file, ?string $picture): bool
    {
        if ($picture !== null && (new \finfo(FILEINFO_MIME_TYPE))->buffer($picture) === 'image/jpeg') {
            $this->put($file, $picture);
        }

        return is_file($file);
    }

    private function put(string $file, string $bytes): void
    {
        Files::ensureDir(dirname($file));
        if (file_put_contents($file, $bytes) === false) {
            throw new \RuntimeException("Could not write '$file'.");
        }
    }
}
