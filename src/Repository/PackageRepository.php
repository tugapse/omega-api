<?php

namespace App\Repository;

use App\Entity\Package;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/** @extends ServiceEntityRepository<Package> */
class PackageRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Package::class);
    }

    /** @return Package[] sorted by name */
    public function findByOwner(string $ownerId): array
    {
        return $this->findBy(['owner' => $ownerId], ['name' => 'ASC']);
    }

    public function findOwned(string $packageId, string $ownerId): ?Package
    {
        return $this->findOneBy(['id' => $packageId, 'owner' => $ownerId]);
    }

    /** The user's package of that name, whatever its case. */
    public function findByName(string $ownerId, string $name): ?Package
    {
        return $this->createQueryBuilder('p')
            ->where('p.owner = :owner AND LOWER(p.name) = LOWER(:name)')
            ->setParameter('owner', $ownerId)
            ->setParameter('name', $name)
            ->setMaxResults(1)
            ->getQuery()
            ->getOneOrNullResult();
    }
}
