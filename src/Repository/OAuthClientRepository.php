<?php

namespace App\Repository;

use App\Entity\OAuthClient;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/** @extends ServiceEntityRepository<OAuthClient> */
class OAuthClientRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, OAuthClient::class);
    }

    public function findByClientId(string $clientId): ?OAuthClient
    {
        return $this->find($clientId);
    }

    /** Removes dynamically registered clients older than $createdBefore that have no associated API tokens. */
    public function deleteInactiveOlderThan(string $createdBefore): int
    {
        return (int) $this->getEntityManager()->getConnection()->executeStatement(
            'DELETE FROM OAuthClients WHERE CreatedAt < :cutoff AND ClientId NOT IN (SELECT ClientId FROM ApiTokens WHERE ClientId IS NOT NULL)',
            ['cutoff' => $createdBefore],
        );
    }
}
