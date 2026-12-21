<?php

namespace App\Tests\Security;

use App\Entity\User;
use App\Security\ConstantTimePasswordVerifier;
use PHPUnit\Framework\TestCase;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

class ConstantTimePasswordVerifierTest extends TestCase
{
    public function testMissingUserStillRunsPasswordHasher(): void
    {
        $hasher = $this->createMock(UserPasswordHasherInterface::class);
        $hasher->expects(self::once())
            ->method('isPasswordValid')
            ->with(
                self::callback(static fn (User $u): bool => str_starts_with($u->getPassword(), '$2y$04$')),
                'any-password',
            )
            ->willReturn(false);

        $verifier = new ConstantTimePasswordVerifier($hasher, 'test');

        self::assertFalse($verifier->verify(null, 'any-password'));
    }

    public function testEmptyPasswordHashStillRunsPasswordHasher(): void
    {
        $user = new User('alice', 'alice@example.com');
        $hasher = $this->createMock(UserPasswordHasherInterface::class);
        $hasher->expects(self::once())
            ->method('isPasswordValid')
            ->with(
                self::callback(static fn (User $u): bool => $u !== $user && str_starts_with($u->getPassword(), '$2y$12$')),
                'any-password',
            )
            ->willReturn(false);

        $verifier = new ConstantTimePasswordVerifier($hasher, 'prod');

        self::assertFalse($verifier->verify($user, 'any-password'));
    }

    public function testValidUserDelegatesToHasher(): void
    {
        $user = new User('alice', 'alice@example.com');
        $user->setPasswordHash('$2y$04$5L66dp298cTPByJy/SkSv.v7q1gGyIJ2Tr7RdLIJPbQSEt1Yc6/I.');

        $hasher = $this->createMock(UserPasswordHasherInterface::class);
        $hasher->expects(self::once())
            ->method('isPasswordValid')
            ->with($user, 'correct-password')
            ->willReturn(true);

        $verifier = new ConstantTimePasswordVerifier($hasher, 'test');

        self::assertTrue($verifier->verify($user, 'correct-password'));
    }
}
