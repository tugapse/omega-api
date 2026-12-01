<?php

namespace App\Http;

use App\Entity\Asset;
use App\Entity\Project;
use App\Entity\User;

/** JSON shapes of the responses, identical to omega-api-cs (camelCase). */
final class View
{
    public static function user(User $user): array
    {
        return [
            'id' => $user->getId(),
            'username' => $user->getUsername(),
            'email' => $user->getEmail(),
            'preferences' => self::preferences($user->getPreferences()),
            'createdAt' => $user->getCreatedAt(),
            'updatedAt' => $user->getUpdatedAt(),
        ];
    }

    /** @param array{theme: string, notificationsEnabled: bool, editorSettings: array<string, string>} $prefs */
    public static function preferences(array $prefs): array
    {
        // An empty map must stay a JSON object, not [].
        $prefs['editorSettings'] = (object) $prefs['editorSettings'];

        return $prefs;
    }

    /** @param array{sceneCount: int, assetCount: int, sizeBytes: int, missingFiles: bool}|null $stats */
    public static function project(Project $project, ?array $stats = null, ?string $lastSceneName = null): array
    {
        $view = [
            'id' => $project->getId(),
            'slug' => $project->getSlug(),
            'ownerId' => $project->getOwnerId(),
            'name' => $project->getName(),
            'description' => $project->getDescription(),
            'status' => $project->getStatus(),
            'settings' => $project->getSettings(),
            'createdAt' => $project->getCreatedAt(),
            'updatedAt' => $project->getUpdatedAt(),
            'lastOpenedAt' => $project->getLastOpenedAt(),
            'lastSceneId' => $project->getLastSceneId(),
            'lastSceneName' => $lastSceneName,
        ];
        if ($stats !== null) {
            $view['stats'] = $stats;
        }

        return $view;
    }

    public static function asset(Asset $asset, bool $missing = false): array
    {
        $view = [
            'id' => $asset->getId(),
            'filename' => $asset->getFilename(),
            'virtualPath' => $asset->getVirtualPath(),
            'assetType' => $asset->getAssetType(),
            'mimeType' => $asset->getMimeType(),
            'sizeBytes' => $asset->getSizeBytes(),
            'sha256' => $asset->getSha256(),
            'createdAt' => $asset->getCreatedAt(),
            'updatedAt' => $asset->getUpdatedAt(),
        ];
        if ($missing) {
            $view['missing'] = true;
        }
        if ($asset->isTrashed()) {
            $view['deletedAt'] = $asset->getDeletedAt();
            $view['originalPath'] = $asset->getOriginalPath();
        }

        return $view;
    }
}
