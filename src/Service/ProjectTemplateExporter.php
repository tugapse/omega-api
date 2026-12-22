<?php

namespace App\Service;

use App\Entity\Asset;
use App\Entity\Project;

/**
 * Writes a project as a template (templates/projects/<id>/): the way back from
 * ProjectTemplateService::seed. `asset://<id>` references become
 * `project://<path>`, the start scene's thumbnail becomes the preview, and
 * what is already in the template outside Files/ (its tests) stays.
 */
class ProjectTemplateExporter
{
    /** Compiled scripts: the editor compiles them when the project opens. */
    private const SKIPPED = ['Build/scripts.js'];

    /** How many problems the error names. */
    private const LISTED = 10;

    public function __construct(
        private readonly AssetService $assets,
        private readonly ThumbnailService $thumbnails,
        private readonly ProjectTemplateService $templates,
    ) {
    }

    /**
     * @param array{name?: string, description?: string, order?: int, category?: string, dimension?: string} $meta what to change in template.json
     * @return array{dir: string, files: int, bytes: int, startScene: ?string, preview: bool}
     */
    public function export(Project $project, string $templateId, array $meta = []): array
    {
        $dir = $this->templates->directory($templateId);
        $assets = array_filter(
            $this->assets->listFor($project),
            fn (Asset $a) => !in_array($a->getVirtualPath(), self::SKIPPED, true),
        );
        // Everything is read and checked before anything is written.
        $files = $this->contents($assets);
        $startScene = $this->startScene($project, $assets);

        Files::removeTree($dir.'/Files');
        foreach ($files as $path => $bytes) {
            Files::ensureDir(dirname($dir.'/Files/'.$path));
            $this->write($dir.'/Files/'.$path, $bytes);
        }
        $this->writeMeta($dir.'/template.json', $project, $startScene, $meta);

        return [
            'dir' => $dir,
            'files' => count($files),
            'bytes' => array_sum(array_map(strlen(...), $files)),
            'startScene' => $startScene?->getVirtualPath(),
            'preview' => $this->writePreview($dir.'/preview.jpg', $startScene),
        ];
    }

    /**
     * @param Asset[] $assets
     * @return array<string, string> the files' bytes by virtual path, with project:// references
     */
    private function contents(array $assets): array
    {
        $paths = [];
        foreach ($assets as $asset) {
            $paths[strtolower($asset->getId())] = $asset->getVirtualPath();
        }
        $files = [];
        $missing = [];
        foreach ($assets as $asset) {
            $path = $asset->getVirtualPath();
            $source = $this->assets->filePath($asset);
            if (!is_file($source)) {
                $missing[] = "'$path' has no file in the storage";
                continue;
            }
            $bytes = (string) file_get_contents($source);
            if (AssetTypes::isText($path)) {
                $bytes = AssetUris::replace($bytes, function (string $id, string $slashes, string $uri) use ($paths, $path, &$missing) {
                    $target = $paths[strtolower($id)] ?? null;
                    if ($target === null) {
                        $missing[] = "'$path' refers to $uri, which is not in the project";
                    }

                    return $target === null ? $uri : ProjectUris::of($target);
                });
            }
            $files[$path] = $bytes;
        }
        if ($missing) {
            $missing = array_values(array_unique($missing));
            $more = count($missing) - self::LISTED;
            throw new \DomainException("The project is not complete:\n- ".implode("\n- ", array_slice($missing, 0, self::LISTED)).($more > 0 ? "\nand $more more." : ''));
        }
        ksort($files);

        return $files;
    }

    /** The project's start scene, or its only scene. @param Asset[] $assets */
    private function startScene(Project $project, array $assets): ?Asset
    {
        $scenes = array_values(array_filter($assets, fn (Asset $a) => $a->getAssetType() === 'scene'));
        foreach ($scenes as $scene) {
            if ($scene->getId() === $project->getSettings()['startScene']) {
                return $scene;
            }
        }

        return count($scenes) === 1 ? $scenes[0] : null;
    }

    private function writeMeta(string $file, Project $project, ?Asset $startScene, array $meta): void
    {
        $before = is_file($file) ? (json_decode((string) file_get_contents($file), true) ?: []) : [];
        $json = array_filter(
            [...['name' => $project->getName(), 'description' => $project->getDescription(), 'order' => 0], ...$before, ...$meta, 'startScene' => $startScene?->getVirtualPath()],
            fn ($value) => $value !== null,
        );
        $this->write($file, json_encode($json, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n");
    }

    /** The start scene's thumbnail, when the editor saved one as a JPEG; else the preview that was there stays. */
    private function writePreview(string $file, ?Asset $startScene): bool
    {
        $thumbnail = $startScene === null ? null : $this->thumbnails->path($startScene);
        if ($thumbnail !== null && ThumbnailService::mimeOf($thumbnail) === 'image/jpeg') {
            $this->write($file, (string) file_get_contents($thumbnail));
        }

        return is_file($file);
    }

    private function write(string $file, string $bytes): void
    {
        if (file_put_contents($file, $bytes) === false) {
            throw new \RuntimeException("Could not write '$file'.");
        }
    }
}
