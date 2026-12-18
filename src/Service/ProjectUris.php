<?php

namespace App\Service;

/**
 * `project://<virtual path>`: how a template's files refer to each other,
 * since their assets get new ids in every project. The path's segments are
 * percent-encoded when needed ("Scenes/Level%201.scene"), and a part of a
 * file may follow it (`project://Models/Bowler.dae#mesh/0`).
 */
final class ProjectUris
{
    private const URI = '~project://([^"\'`\\\\\s)#?]+)~';

    public static function of(string $virtualPath): string
    {
        return 'project://'.implode('/', array_map(rawurlencode(...), explode('/', $virtualPath)));
    }

    /**
     * Replaces every project:// reference in a text.
     *
     * @param callable(string $virtualPath): string $replace
     */
    public static function replace(string $text, callable $replace): string
    {
        return preg_replace_callback(self::URI, fn (array $m) => $replace(rawurldecode($m[1])), $text);
    }
}
