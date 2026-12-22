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
        private readonly ThumbnailService $thumbnails,
        private readonly QuotaService $quotas,
    ) {
    }

    /**
     * Everything the hub shows besides the project itself: stats, the last
     * opened scene's name, the picture.
     *
     * @param Project[] $projects
     * @return array<string, array{stats: array, lastSceneName: ?string, thumbnail: ?array{assetId: string, updatedAt: string}}>
     */
    public function describe(array $projects): array
    {
        $stats = $this->stats($projects);
        $names = $this->lastSceneNames($projects);
        $scenes = $this->liveScenes($projects);
        $out = [];
        foreach ($projects as $p) {
            $id = $p->getId();
            $thumb = $this->thumbnails->forProject($p, $scenes[$id] ?? []);
            $out[$id] = [
                'stats' => $stats[$id],
                'lastSceneName' => $names[$id] ?? null,
                'thumbnail' => $thumb === null ? null : ['assetId' => $thumb['assetId'], 'updatedAt' => $thumb['updatedAt']],
            ];
        }

        return $out;
    }

    /** The project's picture file (see ThumbnailService::forProject), or null. */
    public function thumbnailPath(Project $project): ?string
    {
        return $this->thumbnails->forProject($project, $this->liveScenes([$project])[$project->getId()] ?? [])['path'] ?? null;
    }

    /**
     * @param Project[] $projects
     * @return array<string, array<string, bool>> scene ids not in the trash, by project
     */
    private function liveScenes(array $projects): array
    {
        if ($projects === []) {
            return [];
        }
        $rows = $this->em->createQuery(
            "SELECT a.id, IDENTITY(a.project) AS pid FROM App\\Entity\\Asset a
             WHERE a.project IN (:ids) AND a.deletedAt IS NULL AND a.assetType = 'scene'"
        )->setParameter('ids', array_map(fn (Project $p) => $p->getId(), $projects))->getArrayResult();
        $out = [];
        foreach ($rows as $row) {
            $out[$row['pid']][$row['id']] = true;
        }

        return $out;
    }

    public function create(User $owner, string $name, ?string $description, string $environment, string $version, ?string $template): Project
    {
        $this->quotas->assertCanCreateProject($owner);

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

    /**
     * What the hub shows on each project: scenes, files and their size (not
     * counting the trash), and whether its folder is gone from the disk.
     *
     * @param Project[] $projects
     * @return array<string, array{sceneCount: int, assetCount: int, sizeBytes: int, missingFiles: bool}>
     */
    public function stats(array $projects): array
    {
        $stats = [];
        foreach ($projects as $p) {
            $stats[$p->getId()] = [
                'sceneCount' => 0,
                'assetCount' => 0,
                'sizeBytes' => 0,
                'missingFiles' => !is_dir($this->paths->projectDir($p->getOwnerId(), $p->getId())),
            ];
        }
        if ($stats === []) {
            return [];
        }
        $rows = $this->em->createQuery(
            "SELECT IDENTITY(a.project) AS pid, COUNT(a.id) AS n, SUM(a.sizeBytes) AS size,
                    SUM(CASE WHEN a.assetType = 'scene' THEN 1 ELSE 0 END) AS scenes
             FROM App\Entity\Asset a
             WHERE a.project IN (:ids) AND a.deletedAt IS NULL
             GROUP BY a.project"
        )->setParameter('ids', array_keys($stats))->getArrayResult();
        foreach ($rows as $row) {
            $id = $row['pid'];
            $stats[$id]['assetCount'] = (int) $row['n'];
            $stats[$id]['sizeBytes'] = (int) $row['size'];
            $stats[$id]['sceneCount'] = (int) $row['scenes'];
            // Files listed but no folder: the project's files are gone.
            $stats[$id]['missingFiles'] = $stats[$id]['missingFiles'] && $stats[$id]['assetCount'] > 0;
        }
        foreach ($stats as $id => $s) {
            if ($s['assetCount'] === 0) {
                $stats[$id]['missingFiles'] = false;
            }
        }

        return $stats;
    }

    /**
     * The file names of the projects' last opened scenes ("Level 1.scene"),
     * by project id; trashed or deleted scenes are left out.
     *
     * @param Project[] $projects
     * @return array<string, string>
     */
    public function lastSceneNames(array $projects): array
    {
        $byScene = [];
        foreach ($projects as $p) {
            if ($p->getLastSceneId() !== null) {
                $byScene[$p->getLastSceneId()] = $p->getId();
            }
        }
        if ($byScene === []) {
            return [];
        }
        $rows = $this->em->createQuery(
            'SELECT a.id, a.filename FROM App\Entity\Asset a WHERE a.id IN (:ids) AND a.deletedAt IS NULL'
        )->setParameter('ids', array_keys($byScene))->getArrayResult();
        $names = [];
        foreach ($rows as $row) {
            $names[$byScene[$row['id']]] = $row['filename'];
        }

        return $names;
    }

    /** Remembers that the owner opened the project (on that scene, when it is one of its scenes). */
    public function markOpened(Project $project, ?string $sceneId): Project
    {
        if ($sceneId !== null) {
            $scene = $this->em->getRepository(\App\Entity\Asset::class)->findOneBy(['id' => $sceneId, 'project' => $project->getId()]);
            if ($scene === null || $scene->isTrashed()) {
                throw new BadRequestHttpException('sceneId must be a scene of this project.');
            }
        }
        $project->markOpened($sceneId);
        $this->em->flush();

        return $project;
    }

    /** Archive or unarchive; and the start scene (null clears it). Not a content change, so the project is not touched. */
    public function setState(Project $project, ?string $status, bool $setStartScene, ?string $startScene): Project
    {
        if ($status !== null) {
            $project->setStatus($status);
        }
        if ($setStartScene) {
            if ($startScene !== null) {
                $scene = $this->em->getRepository(\App\Entity\Asset::class)->findOneBy(['id' => $startScene, 'project' => $project->getId()]);
                if ($scene === null || $scene->isTrashed() || $scene->getAssetType() !== 'scene') {
                    throw new BadRequestHttpException('settings.startScene must be a scene of this project.');
                }
            }
            $project->setStartScene($startScene);
        }
        $this->em->flush();

        return $project;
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
