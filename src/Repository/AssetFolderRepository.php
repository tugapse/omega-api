<?php

namespace App\Repository;

use App\Entity\AssetFolder;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/** @extends ServiceEntityRepository<AssetFolder> */
class AssetFolderRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, AssetFolder::class);
    }

    /** @return AssetFolder[] sorted by path */
    public function findByProject(string $projectId): array
    {
        return $this->findBy(['project' => $projectId], ['path' => 'ASC']);
    }

    public function findByPath(string $projectId, string $path): ?AssetFolder
    {
        return $this->findOneBy(['project' => $projectId, 'path' => $path]);
    }

    /** @return AssetFolder[] the folder itself and every folder below it */
    public function findUnder(string $projectId, string $path): array
    {
        return $this->createQueryBuilder('f')
            ->where('f.project = :p AND (f.path = :path OR f.path LIKE :prefix)')
            ->setParameter('p', $projectId)
            ->setParameter('path', $path)
            ->setParameter('prefix', addcslashes($path, '%_').'/%')
            ->getQuery()
            ->getResult();
    }
}
