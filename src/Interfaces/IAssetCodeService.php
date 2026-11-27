<?php

namespace App\Interfaces;

interface IAssetCodeService
{
    /**
     * Get the directory and file structure for a project's workspace.
     *
     * @param string $userUuid
     * @param string $projectId
     * @return array
     */
    public function getWorkspaceTree(string $userUuid, string $projectId): array;

    /**
     * Get the content of a specific file.
     *
     * @param string $userUuid
     * @param string $projectId
     * @param string $path
     * @return string|null
     */
    public function getFileContent(string $userUuid, string $projectId, string $path): ?string;

    /**
     * Create a new file in the project's workspace.
     *
     * @param string $userUuid
     * @param string $projectId
     * @param string $path
     * @param string|null $template
     * @return bool
     */
    public function createFile(string $userUuid, string $projectId, string $path, ?string $template): bool;

    /**
     * Update the content of an existing file.
     *
     * @param string $userUuid
     * @param string $projectId
     * @param string $path
     * @param string $content
     * @return bool
     */
    public function updateFileContent(string $userUuid, string $projectId, string $path, string $content): bool;

    /**
     * Delete a file from the project's workspace.
     *
     * @param string $userUuid
     * @param string $projectId
     * @param string $path
     * @return bool
     */
    public function deleteFile(string $userUuid, string $projectId, string $path): bool;

    /**
     * Get the final compiled JavaScript bundle for the project.
     *
     * @param string $userUuid
     * @param string $projectId
     * @return string|null
     */
    public function getCompiledBundle(string $userUuid, string $projectId): ?string;
}