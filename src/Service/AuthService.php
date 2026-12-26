<?php

namespace App\Service;

use App\Entity\User;
use App\Repository\UserRepository;
use App\Security\AdminSessionVoter;
use App\Security\ConstantTimePasswordVerifier;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

class AuthService
{
    public const MAX_PASSWORD_LENGTH = 72;
    private const MAX_USERNAME_LENGTH = 255;
    private const ADMIN_TOKEN_TTL = 7200; // 2 hours

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly UserRepository $users,
        private readonly UserPasswordHasherInterface $hasher,
        private readonly ConstantTimePasswordVerifier $passwordVerifier,
        private readonly JWTTokenManagerInterface $jwt,
        private readonly StoragePaths $paths,
        #[Autowire(env: 'JWT_ISSUER')] private readonly string $issuer,
        #[Autowire(env: 'JWT_AUDIENCE')] private readonly string $audience,
    ) {
    }

    public function register(string $username, string $email, string $password): User
    {
        if ($this->users->existsWithUsernameOrEmail($username, $email)) {
            throw new BadRequestHttpException('User with this email or username already exists');
        }

        $user = new User($username, $email);
        $user->setPasswordHash($this->hasher->hashPassword($user, $password));
        $this->em->persist($user);
        $this->em->flush();

        Files::ensureDir($this->paths->userDir($user->getId()));

        return $user;
    }

    /** The user, or null when the username or password is wrong. */
    public function authenticate(string $username, string $password): ?User
    {
        if (mb_strlen($username) > self::MAX_USERNAME_LENGTH || strlen($password) > self::MAX_PASSWORD_LENGTH) {
            return null;
        }
        $user = $this->users->findOneBy(['username' => $username]);

        return $this->passwordVerifier->verify($user, $password) ? $user : null;
    }

    /** A token that opens the backoffice too, and lasts less. */
    public function createAdminToken(User $user): string
    {
        return $this->createToken($user, [AdminSessionVoter::CLAIM => true, 'exp' => time() + self::ADMIN_TOKEN_TTL]);
    }

    /** @param array<string, mixed> $claims besides the usual ones */
    public function createToken(User $user, array $claims = []): string
    {
        // Claims: sub = user id (set by lexik from user_id_claim), plus username and token version.
        return $this->jwt->createFromPayload($user, [
            'unique_name' => $user->getUsername(),
            'ver' => $user->getTokenVersion(),
            'iss' => $this->issuer,
            'aud' => $this->audience,
            ...$claims,
        ]);
    }

    public function logout(User $user): void
    {
        $user->incrementTokenVersion();
        $this->em->flush();
    }
}
