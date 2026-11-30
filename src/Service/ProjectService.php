<?php

namespace App\Service;

use App\Entity\Project;
use App\Entity\User;
use App\Repository\ProjectRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

class ProjectService
{
    /** Folders every new project starts with. */
    public const STANDARD_FOLDERS = ['Scenes', 'Materials', 'Textures', 'Geometry', 'Scripts', 'Prefabs', 'Animations', 'Audio', 'Custom'];

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly ProjectRepository $projects,
        private readonly ProjectTemplateService $templates,
        private readonly StoragePaths $paths,
    ) {
    }

    public function create(User $owner, string $name, ?string $description, string $environment, string $version, ?string $template): Project
    {
        $templateId = $template === null || trim($template) === '' ? ProjectTemplateService::DEFAULT_TEMPLATE : $template;
        if (!$this->templates->exists($templateId)) {
            throw new BadRequestHttpException("Unknown project template '$templateId'.");
        }

        $project = new Project($owner, $name, $description, $environment, $version);
        $dir = $this->paths->projectDir($owner->getId(), $project->getId());

        $this->em->wrapInTransaction(function () use ($project, $dir, $templateId) {
            $this->em->persist($project);
            $this->em->flush();
            try {
                foreach (self::STANDARD_FOLDERS as $folder) {
                    Files::ensureDir($dir.'/'.$folder);
                }
                $this->templates->seed($templateId, $project, $dir);
                $this->em->flush();
            } catch (\Throwable $e) {
                // Don't leave a half-seeded project behind (the transaction drops the rows).
                Files::removeTree($dir);
                throw $e;
            }
        });

        return $project;
    }

    /** @return Project[] */
    public function listFor(User $owner): array
    {
        return $this->projects->findByOwner($owner->getId());
    }

    public function find(User $owner, string $projectId): ?Project
    {
        return $this->projects->findOwned($projectId, $owner->getId());
    }

    public function update(Project $project, ?string $name, ?string $description, ?string $environment, ?string $version): Project
    {
        if ($name !== null && $name !== '') {
            $project->rename($name);
        }
        if ($description !== null) {
            $project->setDescription($description);
        }
        $settings = $project->getSettings();
        $project->setSettings(
            $environment !== null && $environment !== '' ? $environment : $settings['environment'],
            $version !== null && $version !== '' ? $version : $settings['version'],
        );
        $project->touch();
        $this->em->flush();

        return $project;
    }

    public function delete(Project $project): void
    {
        Files::removeTree($this->paths->projectDir($project->getOwnerId(), $project->getId()));

        // Assets go too (ON DELETE CASCADE; removed explicitly so it works without FK enforcement).
        $this->em->createQuery('DELETE FROM App\Entity\Asset a WHERE a.project = :p')
            ->setParameter('p', $project->getId())
            ->execute();
        $this->em->createQuery('DELETE FROM App\Entity\AssetFolder f WHERE f.project = :p')
            ->setParameter('p', $project->getId())
            ->execute();
        $this->em->remove($project);
        $this->em->flush();
    }
}
