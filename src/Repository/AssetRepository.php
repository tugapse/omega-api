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

    /** @return Asset[] */
    public function findByProject(string $projectId): array
    {
        return $this->findBy(['project' => $projectId]);
    }
}
