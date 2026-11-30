<?php

namespace App\Service;

use Symfony\Component\Mime\MimeTypes;

/** Asset type and MIME type from a file extension, as omega-api-cs derives them for template files. */
final class AssetTypes
{
    /** Extensions treated as text (project:// references are rewritten in these). */
    public const TEXT_EXTENSIONS = ['scene', 'mat', 'prefab', 'json', 'ts', 'js', 'txt', 'md', 'glsl', 'vert', 'frag', 'obj', 'mtl'];

    public static function extension(string $path): string
    {
        return strtolower(pathinfo($path, PATHINFO_EXTENSION));
    }

    public static function isText(string $path): bool
    {
        return in_array(self::extension($path), self::TEXT_EXTENSIONS, true);
    }

    /** code | image | audio | model | font | prefab | text | raw | scene (the editor mirrors this in asset-paths.ts) */
    public static function assetType(string $path): string
    {
        return match ($ext = self::extension($path)) {
            'scene' => 'scene',
            'prefab' => 'prefab',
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
        if ($ext === 'scene') {
            return 'application/json';
        }

        return MimeTypes::getDefault()->getMimeTypes($ext)[0] ?? 'application/octet-stream';
    }
}
