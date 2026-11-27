<?php

namespace App\Service;

use App\Interfaces\IAssetCodeService;
use App\Interfaces\IPathResolverService;

class AssetCodeService implements IAssetCodeService
{
    private IPathResolverService $pathResolver;

    public function __construct(IPathResolverService $pathResolver)
    {
        $this->pathResolver = $pathResolver;
    }

    public function getWorkspaceTree(string $userUuid, string $projectId): array
    {
        $projectPath = $this->pathResolver->resolveStorageRoot($userUuid . '/' . $projectId);

        if (!is_dir($projectPath)) {
            return [];
        }

        return $this->scanDirectory($projectPath, $projectPath);
    }

    /**
     * Recursively scans a directory and builds a tree structure.
     *
     * @param string $dir The directory to scan.
     * @param string $basePath The base path to calculate relative paths.
     * @return array The directory tree structure.
     */
    private function scanDirectory(string $dir, string $basePath): array
    {
        $result = [];
        $items = scandir($dir);

        if ($items === false) {
            return [];
        }

        foreach ($items as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }

            $path = $dir . DIRECTORY_SEPARATOR . $item;
            $relativePath = ltrim(str_replace($basePath, '', $path), DIRECTORY_SEPARATOR);

            if (is_dir($path)) {
                $result[] = [
                    'name' => $item,
                    'type' => 'directory',
                    'path' => $relativePath,
                    'children' => $this->scanDirectory($path, $basePath),
                ];
            } else {
                $result[] = [
                    'name' => $item,
                    'type' => 'file',
                    'path' => $relativePath,
                ];
            }
        }
        
        // Sort files and directories alphabetically by name
        usort($result, function ($a, $b) {
            // Directories first, then files
            if ($a['type'] === 'directory' && $b['type'] !== 'directory') {
                return -1;
            }
            if ($a['type'] !== 'directory' && $b['type'] === 'directory') {
                return 1;
            }
            return strcmp($a['name'], $b['name']);
        });

        return $result;
    }

    public function getFileContent(string $userUuid, string $projectId, string $path): ?string
    {
        $projectPath = $this->pathResolver->resolveStorageRoot($userUuid . '/' . $projectId);
        $fullPath = $projectPath . DIRECTORY_SEPARATOR . $path;

        // Security: Prevent directory traversal.
        // realpath resolves all symbolic links, '.', '..' and returns the canonicalized absolute pathname.
        $realProjectPath = realpath($projectPath);
        $realFullPath = realpath($fullPath);

        // If realpath fails (e.g., file doesn't exist) or the path is not within the project directory, deny access.
        if ($realFullPath === false || strpos($realFullPath, $realProjectPath) !== 0) {
            return null;
        }
        
        if (!is_file($realFullPath)) {
            return null;
        }

        $content = file_get_contents($realFullPath);

        return $content === false ? null : $content;
    }

    public function createFile(string $userUuid, string $projectId, string $path, ?string $template): bool
    {
        $projectPath = $this->pathResolver->resolveStorageRoot($userUuid . '/' . $projectId);
        $fullPath = $projectPath . DIRECTORY_SEPARATOR . $path;

        // Security: Prevent directory traversal.
        $realProjectPath = realpath($projectPath);

        // If realpath fails on projectPath, it means the base storage for the user/project doesn't exist.
        if ($realProjectPath === false) {
            return false;
        }

        $targetDir = dirname($fullPath);

        // Create the directory if it doesn't exist.
        if (!is_dir($targetDir)) {
            // The third parameter `true` allows the creation of nested directories.
            if (!mkdir($targetDir, 0755, true)) {
                // Failed to create directory
                return false;
            }
        }

        // Now that the directory is guaranteed to exist, we can use realpath for a security check.
        $realTargetDir = realpath($targetDir);

        // Ensure the target directory is within the project path.
        if ($realTargetDir === false || strpos($realTargetDir, $realProjectPath) !== 0) {
            return false;
        }

        // Construct the final path again, now that we know the directory is safe.
        $safeFullPath = $realTargetDir . DIRECTORY_SEPARATOR . basename($path);

        // Prevent overwriting existing file or directory.
        if (file_exists($safeFullPath)) {
            return false;
        }

        // TODO: Handle the 'template' parameter later. For now, create an empty file.
        $content = '';

        return file_put_contents($safeFullPath, $content) !== false;
    }

    public function updateFileContent(string $userUuid, string $projectId, string $path, string $content): bool
    {
        $projectPath = $this->pathResolver->resolveStorageRoot($userUuid . '/' . $projectId);
        $fullPath = $projectPath . DIRECTORY_SEPARATOR . $path;

        // Security: Prevent directory traversal.
        $realProjectPath = realpath($projectPath);
        $realFullPath = realpath($fullPath);

        // If realpath fails (e.g., file doesn't exist) or the path is not within the project directory, deny access.
        if ($realFullPath === false || $realProjectPath === false || strpos($realFullPath, $realProjectPath) !== 0) {
            return false;
        }
        
        // Ensure we are updating a file and not a directory.
        if (!is_file($realFullPath)) {
            return false;
        }

        return file_put_contents($realFullPath, $content) !== false;
    }

    public function deleteFile(string $userUuid, string $projectId, string $path): bool
    {
        $projectPath = $this->pathResolver->resolveStorageRoot($userUuid . '/' . $projectId);
        $fullPath = $projectPath . DIRECTORY_SEPARATOR . $path;

        // Security: Prevent directory traversal.
        $realProjectPath = realpath($projectPath);
        $realFullPath = realpath($fullPath);

        // If realpath fails (e.g., file doesn't exist) or the path is not within the project directory, deny access.
        if ($realFullPath === false || $realProjectPath === false || strpos($realFullPath, $realProjectPath) !== 0) {
            return false;
        }

        // Ensure we are deleting a file and not a directory.
        if (!is_file($realFullPath)) {
            return false;
        }

        if (unlink($realFullPath)) {
            // After deleting the file, check if the parent directory is empty and delete it if so.
            $parentDir = dirname($realFullPath);
            // We should only remove directories that are within the project's path
            if (strpos($parentDir, $realProjectPath) === 0 && $this->isDirEmpty($parentDir)) {
                @rmdir($parentDir); // Use @ to suppress warning if it fails (e.g. race condition)
            }
            return true;
        }

        return false;
    }

    /**
     * Check if a directory is empty.
     *
     * @param string $dir
     * @return bool
     */
    private function isDirEmpty(string $dir): bool
    {
        if (!is_readable($dir)) {
            return false;
        }
        $handle = opendir($dir);
        if ($handle === false) {
             return false;
        }
        while (false !== ($entry = readdir($handle))) {
            if ($entry != "." && $entry != "..") {
                closedir($handle);
                return false;
            }
        }
        closedir($handle);
        return true;
    }

    public function getCompiledBundle(string $userUuid, string $projectId): ?string
    {
        $projectPath = $this->pathResolver->resolveStorageRoot($userUuid . '/' . $projectId);
        // The compiled bundle is expected in the 'dist' subfolder.
        $bundlePath = $projectPath . DIRECTORY_SEPARATOR . 'dist' . DIRECTORY_SEPARATOR . 'bundle.js';

        // Security: Prevent directory traversal.
        $realProjectPath = realpath($projectPath);
        $realBundlePath = realpath($bundlePath);

        // If realpath fails (e.g., file doesn't exist) or the path is not within the project directory, deny access.
        if ($realBundlePath === false || $realProjectPath === false || strpos($realBundlePath, $realProjectPath) !== 0) {
            return null;
        }
        
        if (!is_file($realBundlePath)) {
            return null;
        }

        $content = file_get_contents($realBundlePath);

        return $content === false ? null : $content;
    }
}