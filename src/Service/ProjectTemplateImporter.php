<?php

namespace App\Service;

use App\Util\Slugger;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

/**
 * Makes a template from the zip of a project (ProjectTransferService::export),
 * so a game exported on any server can become an example of this one.
 */
class ProjectTemplateImporter
{
    public function __construct(private readonly ProjectTemplateWriter $writer)
    {
    }

    /** The template id a zip gets when none is given: from the project's name. */
    public function defaultId(string $zipPath): string
    {
        $zip = ZipEntries::open($zipPath);
        try {
            return self::idFor(ProjectTransferService::manifest($zip));
        } finally {
            $zip->close();
        }
    }

    /**
     * @param array{name?: string, description?: string, order?: int, category?: string, dimension?: string} $meta what to change in template.json
     * @param bool $custom with the templates imported in the backoffice, not with the API's own
     * @return array{dir: string, files: int, bytes: int, startScene: ?string, preview: bool, missing: string[]}
     */
    public function import(string $zipPath, string $templateId, array $meta = [], bool $allowMissing = false, bool $custom = false): array
    {
        $zip = ZipEntries::open($zipPath);
        try {
            $manifest = ProjectTransferService::manifest($zip);
            [$assets, $thumbnails] = self::assets($zip, $manifest);
            $settings = is_array($manifest['settings'] ?? null) ? $manifest['settings'] : [];

            return $this->writer->write($templateId, $assets, [
                'name' => is_string($manifest['name'] ?? null) ? $manifest['name'] : $templateId,
                'description' => is_string($manifest['description'] ?? null) ? $manifest['description'] : null,
                'startScene' => is_string($settings['startScene'] ?? null) ? $settings['startScene'] : null,
                'thumbnail' => static fn (string $id): ?string => isset($thumbnails[$id]) ? ZipEntries::read($zip, $thumbnails[$id], ThumbnailService::MAX_BYTES) : null,
                'category' => 'example',
                'dimension' => self::dimension($assets),
            ], $meta, $allowMissing, $custom);
        } finally {
            $zip->close();
        }
    }

    /**
     * What the project in the zip says about itself.
     *
     * @return array{id: string, name: string, description: ?string, dimension: ?string, files: int, bytes: int}
     */
    public function describe(string $zipPath): array
    {
        $zip = ZipEntries::open($zipPath);
        try {
            $manifest = ProjectTransferService::manifest($zip);
            [$assets] = self::assets($zip, $manifest);

            return [
                'id' => self::idFor($manifest),
                'name' => is_string($manifest['name'] ?? null) ? $manifest['name'] : '',
                'description' => is_string($manifest['description'] ?? null) ? $manifest['description'] : null,
                'dimension' => self::dimension($assets),
                'files' => count($assets),
                'bytes' => ZipEntries::declaredSize($zip),
            ];
        } finally {
            $zip->close();
        }
    }

    private static function idFor(array $manifest): string
    {
        $name = $manifest['name'] ?? '';

        return trim((string) preg_replace('/-+/', '-', Slugger::slug(is_string($name) ? $name : '')), '-');
    }

    /** @return array{list<array{id: string, path: string, read: callable(): ?string}>, array<string, string>} the files, and the thumbnails' entries by asset id */
    private static function assets(\ZipArchive $zip, array $manifest): array
    {
        $assets = [];
        $thumbnails = [];
        foreach ($manifest['assets'] as $entry) {
            if (!is_array($entry) || !is_string($entry['path'] ?? null) || !is_string($entry['id'] ?? null)) {
                throw new BadRequestHttpException('manifest.json lists an invalid file.');
            }
            $path = AssetService::validPath($entry['path']);
            $assets[] = [
                'id' => $entry['id'],
                'path' => $path,
                'read' => static fn (): ?string => ZipEntries::read($zip, 'files/'.$path, ZipEntries::MAX_SINGLE_FILE_BYTES),
            ];
            $thumbnail = $entry['thumbnail'] ?? null;
            if (is_string($thumbnail) && ProjectTransferService::isValidThumbnailEntry($thumbnail)) {
                $thumbnails[$entry['id']] = $thumbnail;
            }
        }

        return [$assets, $thumbnails];
    }

    /** The kind of game its project settings say it is. */
    private static function dimension(array $assets): ?string
    {
        foreach ($assets as $asset) {
            if (AssetTypes::assetType($asset['path']) === 'project') {
                $settings = json_decode((string) ($asset['read'])(), true);
                $dimension = is_array($settings) ? ($settings['data']['dimension'] ?? null) : null;

                return in_array($dimension, ProjectTemplateService::DIMENSIONS, true) ? $dimension : null;
            }
        }

        return null;
    }
}
