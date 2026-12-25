<?php

namespace App\Service;

use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

/**
 * Enforces configurable per-user project count, total storage and single-asset size quotas.
 */
class QuotaService
{
    public const DEFAULT_MAX_PROJECTS_PER_USER = 50;
    public const DEFAULT_MAX_USER_STORAGE_BYTES = 2 * 1024 * 1024 * 1024; // 2 GiB
    public const DEFAULT_MAX_ASSET_BYTES = 50 * 1024 * 1024; // 50 MiB

    private readonly int $maxProjectsPerUser;
    private readonly int $maxUserStorageBytes;
    private readonly int $maxAssetBytes;

    public function __construct(
        private readonly EntityManagerInterface $em,
        #[Autowire(env: 'default::OMEGA_MAX_PROJECTS_PER_USER')] ?string $maxProjects = null,
        #[Autowire(env: 'default::OMEGA_MAX_USER_STORAGE_BYTES')] ?string $maxStorage = null,
        #[Autowire(env: 'default::OMEGA_MAX_ASSET_BYTES')] ?string $maxAsset = null,
    ) {
        $this->maxProjectsPerUser = self::parsePositiveInt($maxProjects, self::DEFAULT_MAX_PROJECTS_PER_USER);
        $this->maxUserStorageBytes = self::parsePositiveInt($maxStorage, self::DEFAULT_MAX_USER_STORAGE_BYTES);
        $this->maxAssetBytes = self::parsePositiveInt($maxAsset, self::DEFAULT_MAX_ASSET_BYTES);
    }

    public function assertCanCreateProject(User $user): void
    {
        $count = (int) $this->em->createQuery(
            'SELECT COUNT(p.id) FROM App\Entity\Project p WHERE p.owner = :owner'
        )->setParameter('owner', $user->getId())->getSingleScalarResult();

        if ($count >= $this->maxProjectsPerUser) {
            throw new BadRequestHttpException('Project limit reached for this account.');
        }
    }

    public function assertAssetSizeAllowed(int $sizeBytes): void
    {
        if ($sizeBytes > $this->maxAssetBytes) {
            throw new BadRequestHttpException('File exceeds the maximum allowed asset size.');
        }
    }

    public function assertCanStoreBytes(string $ownerId, int $additionalBytes): void
    {
        if ($additionalBytes <= 0) {
            return;
        }
        $used = (int) $this->em->createQuery(
            'SELECT COALESCE(SUM(a.sizeBytes), 0) FROM App\Entity\Asset a JOIN a.project p WHERE p.owner = :owner'
        )->setParameter('owner', $ownerId)->getSingleScalarResult();
        $used += (int) $this->em->createQuery(
            'SELECT COALESCE(SUM(k.storedBytes), 0) FROM App\Entity\Package k WHERE k.owner = :owner'
        )->setParameter('owner', $ownerId)->getSingleScalarResult();

        if ($used + $additionalBytes > $this->maxUserStorageBytes) {
            throw new BadRequestHttpException('Account storage quota exceeded.');
        }
    }

    private static function parsePositiveInt(?string $value, int $default): int
    {
        if ($value === null || trim($value) === '' || !ctype_digit(trim($value))) {
            return $default;
        }
        $parsed = (int) trim($value);

        return $parsed > 0 ? $parsed : $default;
    }
}
