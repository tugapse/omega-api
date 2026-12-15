<?php

namespace App\Service;

/** Small filesystem helpers shared by the asset and template code. */
final class Files
{
    /**
     * Creates $dir and its parents when missing. Parallel uploads can create the
     * same folders at once: mkdir then fails, so it is silent and tried again.
     */
    public static function ensureDir(string $dir): void
    {
        for ($try = 0; $try < 3; ++$try) {
            if (is_dir($dir) || @mkdir($dir, 0775, true)) {
                return;
            }
            clearstatcache(true, $dir);
        }
        if (!is_dir($dir)) {
            throw new \RuntimeException("Could not create folder '$dir'.");
        }
    }

    public static function removeTree(string $dir): void
    {
        if (!is_dir($dir)) {
            return;
        }
        $items = new \RecursiveIteratorIterator(
            new \RecursiveDirectoryIterator($dir, \FilesystemIterator::SKIP_DOTS),
            \RecursiveIteratorIterator::CHILD_FIRST,
        );
        foreach ($items as $item) {
            $item->isDir() && !$item->isLink() ? rmdir($item->getPathname()) : unlink($item->getPathname());
        }
        rmdir($dir);
    }

    /** Removes $dir and the folders below it that are empty; folders holding files stay. */
    public static function removeEmptyTree(string $dir): void
    {
        if (!is_dir($dir) || is_link($dir)) {
            return;
        }
        foreach (new \FilesystemIterator($dir) as $item) {
            if ($item->isDir() && !$item->isLink()) {
                self::removeEmptyTree($item->getPathname());
            }
        }
        if (!(new \FilesystemIterator($dir))->valid()) {
            rmdir($dir);
        }
    }

    /** Removes empty folders from $start upwards, stopping at (and keeping) $root. */
    public static function removeEmptyParents(string $start, string $root): void
    {
        $root = rtrim($root, '/');
        $current = rtrim($start, '/');
        while ($current !== $root && str_starts_with($current, $root.'/')) {
            if (!is_dir($current) || (new \FilesystemIterator($current))->valid()) {
                return;
            }
            rmdir($current);
            $current = dirname($current);
        }
    }

    /** Moves a file into place, replacing what is there (works across filesystems). */
    public static function moveInto(string $source, string $target): void
    {
        self::ensureDir(dirname($target));
        if (!@rename($source, $target)) {
            if (!copy($source, $target)) {
                throw new \RuntimeException("Could not write '$target'.");
            }
            @unlink($source);
        }
    }
}
