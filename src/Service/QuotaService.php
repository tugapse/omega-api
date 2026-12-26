<?php

namespace App\Service;

use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

/**
 * Enforces the per-user project count, total storage and single-asset size limits (see Limits).
 * A total of bytes may be a float where PHP is 32-bit.
 */
class QuotaService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly Limits $limits,
    ) {
    }

    public function assertCanCreateProject(User $user): void
    {
        $count = (int) $this->em->createQuery(
            'SELECT COUNT(p.id) FROM App\Entity\Project p WHERE p.owner = :owner'
        )->setParameter('owner', $user->getId())->getSingleScalarResult();

        if ($count >= $this->limits->get(Limits::MAX_PROJECTS_PER_USER)) {
            throw new BadRequestHttpException('Project limit reached for this account.');
        }
    }

    public function assertAssetSizeAllowed(int $sizeBytes): void
    {
        if ($sizeBytes > $this->limits->get(Limits::MAX_ASSET_BYTES)) {
            throw new BadRequestHttpException('File exceeds the maximum allowed asset size.');
        }
    }

    public function assertCanStoreBytes(string $ownerId, int $additionalBytes): void
    {
        if ($additionalBytes <= 0) {
            return;
        }
        $used = 0 + $this->em->createQuery(
            'SELECT COALESCE(SUM(a.sizeBytes), 0) FROM App\Entity\Asset a JOIN a.project p WHERE p.owner = :owner'
        )->setParameter('owner', $ownerId)->getSingleScalarResult();
        $used += $this->em->createQuery(
            'SELECT COALESCE(SUM(k.storedBytes), 0) FROM App\Entity\Package k WHERE k.owner = :owner'
        )->setParameter('owner', $ownerId)->getSingleScalarResult();

        if ($used + $additionalBytes > $this->limits->get(Limits::MAX_USER_STORAGE_BYTES)) {
            throw new BadRequestHttpException('Account storage quota exceeded.');
        }
    }
}
