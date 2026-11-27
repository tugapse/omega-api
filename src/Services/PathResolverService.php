<?php

namespace App\Services;

use App\Interfaces\IPathResolverService;
use Psr\Log\LoggerInterface;

class PathResolverService implements IPathResolverService
{
    private const PROJECTS_ROOT_KEY = 'OMEGA_PROJECTS_STORAGE_ROOT';
    private string $appBasePath;
    private LoggerInterface $logger;

    public function __construct(string $appBasePath, LoggerInterface $logger)
    {
        $this->appBasePath = $appBasePath;
        $this->logger = $logger;
    }

    public function resolveStorageRoot(string $defaultFallbackSubfolder = ''): string
    {
        $envRoot = getenv(self::PROJECTS_ROOT_KEY);

        if (!empty($envRoot)) {
            $this->logger->info(
                sprintf("[PathResolver] Found environment variable '%s': %s", self::PROJECTS_ROOT_KEY, $envRoot)
            );

            // Expand ~ or $HOME
            if (strpos($envRoot, '$HOME') !== false) {
                $homePath = getenv('HOME') ?: ($_SERVER['HOME'] ?? '');
                $envRoot = str_replace('$HOME', $homePath, $envRoot);
            } elseif (str_starts_with($envRoot, '~')) {
                $homePath = getenv('HOME') ?: ($_SERVER['HOME'] ?? '');
                $envRoot = $homePath . DIRECTORY_SEPARATOR . ltrim($envRoot, '~/');
            }

            $fullResolvedPath = realpath($envRoot);
            if (!$fullResolvedPath) {
                // Handle error: path does not exist or is invalid
                $this->logger->error("[PathResolver] The resolved path does not exist: {$envRoot}");
                // For now, we will proceed to fallback, but a more robust implementation might throw an exception.
            } else {
                 $this->logger->info("[PathResolver] Fully expanded path target: {$fullResolvedPath}");
                 return $fullResolvedPath;
            }
        }

        // Fallback Logic
        $this->logger->warning(
            sprintf("[PathResolver] Environment variable '%s' is NULL or empty.", self::PROJECTS_ROOT_KEY)
        );
        
        $safeFolder = empty($defaultFallbackSubfolder) ? 'storage' : $defaultFallbackSubfolder;
        $fallbackPath = $this->appBasePath . DIRECTORY_SEPARATOR . $safeFolder;

        $this->logger->info("[PathResolver] Defensive fallback route applied: {$fallbackPath}");
        
        // Ensure the directory exists
        if (!is_dir($fallbackPath)) {
            if (!mkdir($fallbackPath, 0775, true) && !is_dir($fallbackPath)) {
                 $this->logger->error("[PathResolver] Failed to create fallback directory: {$fallbackPath}");
                 // Throwing an exception is critical here as the application cannot function without storage.
                 throw new \RuntimeException(sprintf('Directory "%s" was not created', $fallbackPath));
            }
        }

        $realFallbackPath = realpath($fallbackPath);
        if ($realFallbackPath === false) {
            $this->logger->error("[PathResolver] Fallback path does not exist or is not accessible: {$fallbackPath}");
            throw new \RuntimeException("Could not resolve fallback storage path.");
        }
        
        return $realFallbackPath;
    }
}