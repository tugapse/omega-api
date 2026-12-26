<?php

namespace App\Service;

use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Where project files live: {root}/{userId}/projects/{projectId}/{virtualPath}.
 * The root is OMEGA_PROJECTS_STORAGE_ROOT (default ~/omega-storage).
 */
class StoragePaths
{
    public const DEFAULT_ROOT = '~/omega-storage';

    private readonly string $root;

    public function __construct(
        #[Autowire(env: 'default::OMEGA_PROJECTS_STORAGE_ROOT')] ?string $configuredRoot = null,
    ) {
        $root = $configuredRoot === null || trim($configuredRoot) === '' ? self::DEFAULT_ROOT : $configuredRoot;
        $this->root = rtrim(self::expandHome($root), '/');
    }

    public function root(): string
    {
        return $this->root;
    }

    /** Templates imported in the backoffice: beside the users' folders, which are named by id. */
    public function templatesDir(): string
    {
        return $this->root.'/templates';
    }

    public function userDir(string $userId): string
    {
        return $this->root.'/'.$userId;
    }

    public function projectDir(string $userId, string $projectId): string
    {
        return $this->root.'/'.$userId.'/projects/'.$projectId;
    }

    private static function expandHome(string $path): string
    {
        $home = getenv('HOME') ?: ($_SERVER['HOME'] ?? null);
        if ($home === null && function_exists('posix_getpwuid')) {
            $home = posix_getpwuid(posix_geteuid())['dir'] ?? null;
        }
        if ($home === null) {
            return $path;
        }
        if (str_contains($path, '$HOME')) {
            return str_replace('$HOME', $home, $path);
        }
        if ($path === '~') {
            return $home;
        }
        if (str_starts_with($path, '~/')) {
            return $home.substr($path, 1);
        }

        return $path;
    }
}
