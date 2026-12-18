<?php

namespace App\Repository;

use App\Entity\OAuthCode;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/** @extends ServiceEntityRepository<OAuthCode> */
class OAuthCodeRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, OAuthCode::class);
    }

    public function findByCodeHash(string $codeHash): ?OAuthCode
    {
        return $this->find($codeHash);
    }
}
