<?php

namespace App\Service;

/**
 * Where a package's files go. Scripts only compile under Scripts/, so a
 * package has two folders in a project: `Packages/<folder>/` and
 * `Scripts/Packages/<folder>/`. Its files never land on the project's own.
 */
final class PackageLayout
{
    public const SCRIPTS = 'Scripts/';
    public const FILES_ROOT = 'Packages/';
    public const SCRIPTS_ROOT = 'Scripts/Packages/';

    /**
     * The files' paths inside the package. Scripts keep theirs below Scripts/
     * (they import each other by relative path); the others lose the folders
     * they all share. Files that are already in the package's folders of the
     * project go back to the place they have in the package.
     *
     * @param array<string, string> $paths virtual path by key
     * @param ?string $folder the package's folder in that project, when it is there
     * @return array<string, array{script: bool, path: string}> by the same keys
     */
    public static function pack(array $paths, ?string $folder = null): array
    {
        $scripts = $installed = $others = [];
        foreach ($paths as $key => $path) {
            $scriptsRoot = self::SCRIPTS_ROOT.$folder.'/';
            $filesRoot = self::FILES_ROOT.$folder.'/';
            if ($folder !== null && str_starts_with($path, $scriptsRoot)) {
                $scripts[$key] = substr($path, strlen($scriptsRoot));
            } elseif (str_starts_with($path, self::SCRIPTS)) {
                $scripts[$key] = substr($path, strlen(self::SCRIPTS));
            } elseif ($folder !== null && str_starts_with($path, $filesRoot)) {
                $installed[$key] = substr($path, strlen($filesRoot));
            } else {
                $others[$key] = $path;
            }
        }
        $shared = strlen(self::sharedFolder($others));
        $files = $installed + array_map(static fn (string $path) => substr($path, $shared), $others);

        $packed = [];
        foreach ([[true, $scripts], [false, $files]] as [$script, $group]) {
            $taken = [];
            foreach ($group as $key => $path) {
                // Two folders brought together can hold files of the same name.
                for ($i = 1, $free = $path; isset($taken[strtolower($free)]); ++$i) {
                    $free = $i.'/'.$path;
                }
                $taken[strtolower($free)] = true;
                $packed[$key] = ['script' => $script, 'path' => $free];
            }
        }

        return $packed;
    }

    /** A packed file's virtual path in a project where the package's folder is $folder. */
    public static function target(string $folder, bool $script, string $path): string
    {
        return ($script ? self::SCRIPTS_ROOT : self::FILES_ROOT).$folder.'/'.$path;
    }

    /** A folder name for a package: its name without what a path cannot have. */
    public static function folderName(string $name): string
    {
        $folder = preg_replace('/[<>:"|?*\/\\\\\x00-\x1F]+/', '-', $name);
        $folder = trim((string) preg_replace('/\.{2,}/', '.', $folder), ' .');

        return $folder === '' ? 'Package' : $folder;
    }

    /** "Textures/Wood/" for files that are all somewhere below it, "" when they share none. @param string[] $paths */
    private static function sharedFolder(array $paths): string
    {
        $shared = null;
        foreach ($paths as $path) {
            $folders = array_slice(explode('/', $path), 0, -1);
            if ($shared === null) {
                $shared = $folders;
                continue;
            }
            $same = 0;
            while ($same < count($shared) && $same < count($folders) && $shared[$same] === $folders[$same]) {
                ++$same;
            }
            $shared = array_slice($shared, 0, $same);
        }

        return $shared ? implode('/', $shared).'/' : '';
    }
}
