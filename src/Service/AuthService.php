<?php

namespace App\Service;

use App\Entity\User;
use App\Repository\UserRepository;
use App\Security\ConstantTimePasswordVerifier;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

class AuthService
{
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

    /** A token for the user, or null when the username or password is wrong. */
    public function login(string $username, string $password): ?string
    {
        $user = $this->users->findOneBy(['username' => $username]);
        if (!$this->passwordVerifier->verify($user, $password)) {
            return null;
        }

        return $this->createToken($user);
    }

    public function createToken(User $user): string
    {
        // Claims: sub = user id (set by lexik from user_id_claim), plus username and token version.
        return $this->jwt->createFromPayload($user, [
            'unique_name' => $user->getUsername(),
            'ver' => $user->getTokenVersion(),
            'iss' => $this->issuer,
            'aud' => $this->audience,
        ]);
    }

    public function logout(User $user): void
    {
        $user->incrementTokenVersion();
        $this->em->flush();
    }
}
