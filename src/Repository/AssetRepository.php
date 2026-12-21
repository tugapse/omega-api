<?php

namespace App\Repository;

use App\Entity\Asset;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/** @extends ServiceEntityRepository<Asset> */
class AssetRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Asset::class);
    }

    /** The asset if it is in the project and the project belongs to the user. */
    public function findOwned(string $projectId, string $assetId, string $ownerId): ?Asset
    {
        return $this->createQueryBuilder('a')
            ->join('a.project', 'p')
            ->where('a.id = :asset AND p.id = :project AND p.owner = :owner')
            ->setParameters(new \Doctrine\Common\Collections\ArrayCollection([
                new \Doctrine\ORM\Query\Parameter('asset', $assetId),
                new \Doctrine\ORM\Query\Parameter('project', $projectId),
                new \Doctrine\ORM\Query\Parameter('owner', $ownerId),
            ]))
            ->getQuery()
            ->getOneOrNullResult();
    }

    public function findByPath(string $projectId, string $virtualPath): ?Asset
    {
        return $this->findOneBy(['project' => $projectId, 'virtualPath' => $virtualPath]);
    }

    /** @return Asset[] assets that are not in the trash */
    public function findByProject(string $projectId): array
    {
        return $this->findBy(['project' => $projectId, 'deletedAt' => null]);
    }

    /** @return Asset[] assets in the trash, most recently deleted first */
    public function findTrashed(string $projectId): array
    {
        return $this->createQueryBuilder('a')
            ->where('a.project = :p AND a.deletedAt IS NOT NULL')
            ->setParameter('p', $projectId)
            ->orderBy('a.deletedAt', 'DESC')
            ->getQuery()
            ->getResult();
    }

    /** @return Asset[] live assets whose path is inside the folder $path */
    public function findUnder(string $projectId, string $path): array
    {
        $escaped = str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $path);

        return $this->createQueryBuilder('a')
            ->where("a.project = :p AND a.deletedAt IS NULL AND a.virtualPath LIKE :prefix ESCAPE '!'")
            ->setParameter('p', $projectId)
            ->setParameter('prefix', $escaped.'/%')
            ->getQuery()
            ->getResult();
    }

    /** Latest UpdatedAt timestamp across all assets in the project (including trashed), or null if none. */
    public function latestUpdatedAt(string $projectId): ?string
    {
        $value = $this->createQueryBuilder('a')
            ->select('MAX(a.updatedAt)')
            ->where('a.project = :p')
            ->setParameter('p', $projectId)
            ->getQuery()
            ->getSingleScalarResult();

        return is_string($value) && $value !== '' ? $value : null;
    }
}
