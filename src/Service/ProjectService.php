<?php

namespace App\Service;

use App\Dto\Project\ProjectCreateDto;
use App\Dto\Project\ProjectUpdateDto;
use App\Entity\Project;
use App\Entity\User;
use App\Interfaces\IPathResolverService;
use App\Interfaces\IProjectService;
use App\Repository\ProjectRepository;
use Psr\Log\LoggerInterface;
use Symfony\Component\Filesystem\Exception\IOExceptionInterface;
use Symfony\Component\Filesystem\Filesystem;
use Symfony\Component\String\Slugger\SluggerInterface;

class ProjectService implements IProjectService
{
    private const PROJECT_SCAFFOLD_DIRECTORIES = [
        'scenes',
        'assets',
        'scripts',
        'builds',
        'settings'
    ];

    private ProjectRepository $projectRepository;
    private IPathResolverService $pathResolver;
    private SluggerInterface $slugger;
    private Filesystem $filesystem;
    private LoggerInterface $logger;

    public function __construct(
        ProjectRepository $projectRepository,
        IPathResolverService $pathResolver,
        SluggerInterface $slugger,
        Filesystem $filesystem,
        LoggerInterface $logger
    ) {
        $this->projectRepository = $projectRepository;
        $this->pathResolver = $pathResolver;
        $this->slugger = $slugger;
        $this->filesystem = $filesystem;
        $this->logger = $logger;
    }

    public function createProject(ProjectCreateDto $dto, User $owner): Project
    {
        $project = new Project();
        $slug = $this->slugger->slug($dto->name)->lower();
        $project->setName($dto->name);
        $project->setSlug((string)$slug);
        $project->setDescription($dto->description);
        $project->setOwner($owner);

        // Persist to get ID
        $this->projectRepository->save($project, true);
        $this->logger->info(sprintf("Project entity created with ID: %s", $project->getId()));

        try {
            $this->scaffoldProjectDirectory($project);
        } catch (\Exception $e) {
            // Rollback DB operation if filesystem fails
            $this->logger->error(sprintf("Filesystem scaffolding failed for project %s. Rolling back database entry.", $project->getId()));
            $this->projectRepository->remove($project, true);
            throw $e; // Re-throw exception after rollback
        }

        return $project;
    }

    public function getProject(string $projectId, User $owner): ?Project
    {
        return $this->projectRepository->findOneBy(['id' => $projectId, 'owner' => $owner]);
    }

    public function listProjectsByOwner(User $owner): array
    {
        return $this->projectRepository->findBy(['owner' => $owner]);
    }

    public function updateProject(string $projectId, ProjectUpdateDto $dto, User $owner): ?Project
    {
        $project = $this->getProject($projectId, $owner);
        if (!$project) {
            return null;
        }

        if ($dto->name !== null) {
            $project->setName($dto->name);
            $slug = $this->slugger->slug($dto->name)->lower();
            $project->setSlug((string)$slug);
        }

        if ($dto->description !== null) {
            $project->setDescription($dto->description);
        }

        if ($dto->settings !== null) {
            // Assuming settings are fully replaced
            $project->getSettings()->setEngineVersion($dto->settings->engineVersion);
            $project->getSettings()->setMetaData($dto->settings->metaData);
        }
        
        $project->setUpdatedAt(new \DateTimeImmutable());

        $this->projectRepository->save($project, true);

        return $project;
    }

    public function deleteProject(string $projectId, User $owner): bool
    {
        $project = $this->getProject($projectId, $owner);
        if (!$project) {
            return false;
        }

        // 1. Delete filesystem directory
        $projectPath = $this->getProjectStoragePath($project);
        try {
            if ($this->filesystem->exists($projectPath)) {
                $this->filesystem->remove($projectPath);
                $this->logger->info(sprintf("Successfully deleted project directory: %s", $projectPath));
            } else {
                $this->logger->warning(sprintf("Project directory not found for deletion, but proceeding with DB removal. Path: %s", $projectPath));
            }
        } catch (IOExceptionInterface $e) {
            $this->logger->error(sprintf("Failed to delete project directory for project %s: %s", $projectId, $e->getMessage()));
            // We should probably stop here and not delete the DB entry to avoid orphans.
            // Depending on business logic, you might want to handle this differently.
            return false;
        }

        // 2. Delete database record
        $this->projectRepository->remove($project, true);
        $this->logger->info(sprintf("Successfully deleted project entity with ID: %s", $projectId));

        return true;
    }

    private function getProjectStoragePath(Project $project): string
    {
        $storageRoot = $this->pathResolver->resolveStorageRoot();
        // Path: <storage_root>/{ownerId}/projects/{projectId}
        return sprintf(
            '%s%s%s%s%s%s%s',
            $storageRoot,
            DIRECTORY_SEPARATOR,
            $project->getOwner()->getId(),
            DIRECTORY_SEPARATOR,
            'projects',
            DIRECTORY_SEPARATOR,
            $project->getId()
        );
    }
    
    private function scaffoldProjectDirectory(Project $project): void
    {
        $projectPath = $this->getProjectStoragePath($project);
        $this->logger->info(sprintf("Scaffolding project at: %s", $projectPath));

        try {
            $this->filesystem->mkdir($projectPath);
            foreach (self::PROJECT_SCAFFOLD_DIRECTORIES as $dir) {
                $this->filesystem->mkdir($projectPath . DIRECTORY_SEPARATOR . $dir);
            }
            $this->logger->info(sprintf("Successfully scaffolded project structure for project ID: %s", $project->getId()));
        } catch (IOExceptionInterface $e) {
            $this->logger->error(sprintf("An error occurred while creating project directory structure for project %s: %s", $project->getId(), $e->getMessage()));
            // This exception should be caught by the caller (`createProject`) to trigger a rollback.
            throw $e;
        }
    }
}