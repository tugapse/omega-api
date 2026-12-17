<?php

namespace App\Service;

/** `asset://<id>` references in text files, also with JSON-escaped slashes (`asset:\/\/<id>`). */
final class AssetUris
{
    private const URI = '#asset:(//|\\\\/\\\\/)([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})#';

    /**
     * Replaces every asset:// reference in a text.
     *
     * @param callable(string $id, string $slashes, string $uri): string $replace the id as written, its slashes and the whole reference
     */
    public static function replace(string $text, callable $replace): string
    {
        return preg_replace_callback(self::URI, fn (array $m) => $replace($m[2], $m[1], $m[0]), $text);
    }
}
