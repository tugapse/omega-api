<?php

namespace App\Interfaces;

use App\Dto\Project\ProjectCreateDto;
use App\Dto\Project\ProjectUpdateDto;
use App\Entity\Project;
use App\Entity\User;

interface IProjectService
{
    /**
     * Creates a new project, persists it, and sets up its file system workspace.
     *
     * @param ProjectCreateDto $dto The data for the new project.
     * @param User $owner The user who owns the project.
     * @return Project The newly created project entity.
     */
    public function createProject(ProjectCreateDto $dto, User $owner): Project;

    /**
     * Retrieves all projects belonging to a specific owner.
     *
     * @param User $owner The owner of the projects.
     * @return Project[] An array of Project entities.
     */
    public function listProjectsByOwner(User $owner): array;

    /**
     * Retrieves a single project if the user is the owner.
     *
     * @param string $projectId The ID of the project to retrieve.
     * @param User $owner The user requesting the project.
     * @return Project|null The project entity or null if not found or not owned by the user.
     */
    public function getProject(string $projectId, User $owner): ?Project;

    /**
     * Updates the details of an existing project.
     *
     * @param string $projectId The ID of the project to update.
     * @param ProjectUpdateDto $dto The data to update.
     * @param User $owner The user requesting the update.
     * @return Project|null The updated project entity or null if not found.
     */
    public function updateProject(string $projectId, ProjectUpdateDto $dto, User $owner): ?Project;

    /**
     * Deletes a project from the database and removes its associated file system directory.
     *
     * @param string $projectId The ID of the project to delete.
     * @param User $owner The user requesting the deletion.
     * @return bool True on success, false if the project was not found.
     */
    public function deleteProject(string $projectId, User $owner): bool;
}