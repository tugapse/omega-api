<?php

namespace App\Security;

use App\Entity\User;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

/**
 * Verifies user passwords in constant time with respect to user existence.
 *
 * When a user does not exist or has no stored hash, a dummy bcrypt verification
 * with the same cost factor is still executed so response latency cannot be
 * used to enumerate valid usernames.
 */
final class ConstantTimePasswordVerifier
{
    // Precomputed bcrypt hashes matching config/packages/security.yaml cost factors.
    private const DUMMY_HASH_PROD = '$2y$12$WFHiLDOUzhAVgXNToVO/ZOCcBke8NATLbhY/wo1Yl6U7VtfIcarXa';
    private const DUMMY_HASH_TEST = '$2y$04$5L66dp298cTPByJy/SkSv.v7q1gGyIJ2Tr7RdLIJPbQSEt1Yc6/I.';

    private ?User $dummyUser = null;

    public function __construct(
        private readonly UserPasswordHasherInterface $hasher,
        #[Autowire('%kernel.environment%')] private readonly string $env = 'prod',
    ) {
    }

    public function verify(?User $user, string $plainPassword): bool
    {
        if ($user === null || $user->getPassword() === '') {
            $this->hasher->isPasswordValid($this->dummyUser(), $plainPassword);

            return false;
        }

        return $this->hasher->isPasswordValid($user, $plainPassword);
    }

    private function dummyUser(): User
    {
        if ($this->dummyUser === null) {
            $dummy = new User('__dummy__', 'dummy@invalid.local');
            $dummy->setPasswordHash($this->env === 'test' ? self::DUMMY_HASH_TEST : self::DUMMY_HASH_PROD);
            $this->dummyUser = $dummy;
        }

        return $this->dummyUser;
    }
}
