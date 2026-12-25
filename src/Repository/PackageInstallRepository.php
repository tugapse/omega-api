<?php

namespace App\Repository;

use App\Entity\PackageInstall;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/** @extends ServiceEntityRepository<PackageInstall> */
class PackageInstallRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, PackageInstall::class);
    }

    /** @return PackageInstall[] */
    public function findByProject(string $projectId): array
    {
        return $this->findBy(['project' => $projectId]);
    }

    public function findOne(string $projectId, string $packageId): ?PackageInstall
    {
        return $this->findOneBy(['project' => $projectId, 'package' => $packageId]);
    }
}
