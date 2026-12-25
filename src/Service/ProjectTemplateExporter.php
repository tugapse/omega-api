<?php

namespace App\Service;

use App\Entity\Project;

/** Writes a project of this server as a template: the way back from ProjectTemplateService::seed. */
class ProjectTemplateExporter
{
    public function __construct(
        private readonly AssetService $assets,
        private readonly ThumbnailService $thumbnails,
        private readonly ProjectTemplateWriter $writer,
    ) {
    }

    /**
     * @param array{name?: string, description?: string, order?: int, category?: string, dimension?: string} $meta what to change in template.json
     * @return array{dir: string, files: int, bytes: int, startScene: ?string, preview: bool, missing: string[]}
     */
    public function export(Project $project, string $templateId, array $meta = []): array
    {
        $assets = $this->assets->listFor($project);
        $byId = [];
        $files = [];
        foreach ($assets as $asset) {
            $byId[$asset->getId()] = $asset;
            $path = $this->assets->filePath($asset);
            $files[] = [
                'id' => $asset->getId(),
                'path' => $asset->getVirtualPath(),
                'read' => static fn (): ?string => is_file($path) ? (string) file_get_contents($path) : null,
            ];
        }

        return $this->writer->write($templateId, $files, [
            'name' => $project->getName(),
            'description' => $project->getDescription(),
            'startScene' => $project->getSettings()['startScene'],
            'thumbnail' => function (string $sceneId) use ($byId): ?string {
                $thumbnail = $this->thumbnails->path($byId[$sceneId]);

                return $thumbnail === null ? null : (string) file_get_contents($thumbnail);
            },
        ], $meta);
    }
}
