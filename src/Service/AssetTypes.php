<?php

namespace App\Service;

use Symfony\Component\Mime\MimeTypes;

/** Asset type and MIME type from a file extension (template files, uploads without asset_type). */
final class AssetTypes
{
    /** Extensions treated as text (project:// references are rewritten in these). */
    public const TEXT_EXTENSIONS = ['scene', 'mat', 'prefab', 'relief', 'prop', 'quality', 'shadergraph', 'shadernode', 'json', 'ts', 'js', 'txt', 'md', 'glsl', 'vert', 'frag', 'obj', 'mtl'];

    public static function extension(string $path): string
    {
        return strtolower(pathinfo($path, PATHINFO_EXTENSION));
    }

    public static function isText(string $path): bool
    {
        return in_array(self::extension($path), self::TEXT_EXTENSIONS, true);
    }

    /** code | image | audio | model | font | prefab | relief | prop | quality | text | raw | scene (the editor mirrors this in asset-kinds.ts) */
    public static function assetType(string $path): string
    {
        return match ($ext = self::extension($path)) {
            'scene' => 'scene',
            'prefab' => 'prefab',
            'relief' => 'relief',
            'prop' => 'prop',
            'quality' => 'quality',
            'shadergraph' => 'shadergraph',
            'shadernode' => 'shadernode',
            'mat' => 'material',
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
        if (in_array($ext, ['scene', 'relief', 'prop', 'quality', 'shadergraph', 'shadernode', 'mat'], true)) {
            return 'application/json';
        }

        return MimeTypes::getDefault()->getMimeTypes($ext)[0] ?? 'application/octet-stream';
    }
}
