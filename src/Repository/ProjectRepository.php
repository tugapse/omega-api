<?php

namespace App\Repository;

use App\Entity\Project;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/** @extends ServiceEntityRepository<Project> */
class ProjectRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Project::class);
    }

    /** The project if it belongs to the user; other users' projects look missing. */
    public function findOwned(string $projectId, string $ownerId): ?Project
    {
        return $this->findOneBy(['id' => $projectId, 'owner' => $ownerId]);
    }

    /** @return Project[] */
    public function findByOwner(string $ownerId): array
    {
        return $this->findBy(['owner' => $ownerId]);
    }
}
