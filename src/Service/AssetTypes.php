<?php

namespace App\Service;

use Symfony\Component\Mime\MimeTypes;

/** Asset type and MIME type from a file extension (template files, uploads without asset_type). */
final class AssetTypes
{
    /** Extensions treated as text (project:// references are rewritten in these). */
    public const TEXT_EXTENSIONS = ['scene', 'mat', 'cubemap', 'prefab', 'relief', 'prop', 'quality', 'project', 'shadergraph', 'shadernode', 'vscript', 'anim', 'json', 'ts', 'js', 'txt', 'md', 'glsl', 'vert', 'frag', 'obj', 'mtl'];

    /** Known assetType values accepted by the API. */
    public const ASSET_TYPES = [
        'scene', 'prefab', 'relief', 'prop', 'quality', 'project', 'shadergraph', 'shadernode', 'vscript', 'animation',
        'material', 'cubemap', 'image', 'code', 'audio', 'model', 'font', 'text', 'raw',
    ];

    /** Active web MIME types that must never be served directly as uploaded content. */
    private const UNSAFE_MIMES = [
        'text/html',
        'application/xhtml+xml',
        'image/svg+xml',
        'text/javascript',
        'application/javascript',
        'application/x-javascript',
        'application/x-httpd-php',
        'text/x-php',
    ];

    public static function isValidAssetType(string $type): bool
    {
        return in_array($type, self::ASSET_TYPES, true);
    }

    public static function extension(string $path): string
    {
        return strtolower(pathinfo($path, PATHINFO_EXTENSION));
    }

    public static function isText(string $path): bool
    {
        return in_array(self::extension($path), self::TEXT_EXTENSIONS, true);
    }

    /** code | image | audio | model | font | prefab | relief | prop | quality | project | text | raw | scene (the editor mirrors this in asset-kinds.ts) */
    public static function assetType(string $path): string
    {
        return match ($ext = self::extension($path)) {
            'scene' => 'scene',
            'prefab' => 'prefab',
            'relief' => 'relief',
            'prop' => 'prop',
            'quality' => 'quality',
            'project' => 'project',
            'shadergraph' => 'shadergraph',
            'shadernode' => 'shadernode',
            'vscript' => 'vscript',
            'anim' => 'animation',
            'mat' => 'material',
            'cubemap' => 'cubemap',
            'png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg' => 'image',
            'ts', 'js' => 'code',
            'wav', 'mp3', 'ogg', 'flac', 'm4a' => 'audio',
            'fbx', 'dae', 'glb', 'gltf', 'obj' => 'model',
            'ttf', 'otf', 'woff', 'woff2' => 'font',
            default => in_array($ext, self::TEXT_EXTENSIONS, true) ? 'text' : 'raw',
        };
    }

    public static function mimeType(string $path): string
    {
        $ext = self::extension($path);
        if (in_array($ext, ['scene', 'relief', 'prop', 'quality', 'project', 'shadergraph', 'shadernode', 'vscript', 'anim', 'mat', 'cubemap'], true)) {
            return 'application/json';
        }

        return MimeTypes::getDefault()->getMimeTypes($ext)[0] ?? 'application/octet-stream';
    }

    /**
     * Derives a safe server-side MIME type from the path (and optionally file bytes),
     * neutralizing active web content types like HTML/SVG/JS.
     */
    public static function safeMimeType(string $path, ?string $sourceFile = null): string
    {
        $mime = self::mimeType($path);
        if ($mime === 'application/octet-stream' && $sourceFile !== null && is_file($sourceFile)) {
            $detected = (new \finfo(FILEINFO_MIME_TYPE))->file($sourceFile);
            if (is_string($detected) && $detected !== '') {
                $mime = $detected;
            }
        }
        $normalized = strtolower(trim(explode(';', $mime)[0]));
        if (in_array($normalized, self::UNSAFE_MIMES, true)) {
            return 'application/octet-stream';
        }

        return $normalized !== '' ? $normalized : 'application/octet-stream';
    }
}
