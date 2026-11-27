<?php

namespace App\Services;

use App\Entity\User;
use App\Exception\AuthenticationException;
use App\Exception\UserExistsException;
use App\Interfaces\IAuthService;
use App\Interfaces\IPathResolverService;
use App\Repository\UserRepository;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

class AuthService implements IAuthService
{
    public function __construct(
        private readonly UserRepository $userRepository,
        private readonly UserPasswordHasherInterface $passwordHasher,
        private readonly EntityManagerInterface $entityManager,
        private readonly IPathResolverService $pathResolver,
        private readonly JWTTokenManagerInterface $jwtManager
    ) {
    }

    /**
     * @param array<string, string> $data
     * @throws UserExistsException
     */
    public function register(array $data): User
    {
        // 1. Uniqueness Check
        $existingUser = $this->userRepository->findOneBy(['email' => $data['email']]);
        if ($existingUser) {
            throw new UserExistsException('A user with this email already exists.');
        }

        $existingUser = $this->userRepository->findOneBy(['username' => $data['username']]);
        if ($existingUser) {
            throw new UserExistsException('A user with this username already exists.');
        }

        // 2. Entity Creation
        $user = new User();
        $user->setUsername($data['username']);
        $user->setEmail($data['email']);

        // 3. Password Hashing
        $hashedPassword = $this->passwordHasher->hashPassword($user, $data['password']);
        $user->setPassword($hashedPassword);

        // 4. Database Insertion
        $this->entityManager->persist($user);
        $this->entityManager->flush();

        // 5. File System Scaffolding
        $storagePath = $this->pathResolver->getStoragePath();
        $userDirectory = $storagePath . '/' . $user->getId();
        if (!is_dir($userDirectory)) {
            mkdir($userDirectory, 0775, true);
        }

        // 6. Return response
        return $user;
    }

    /**
     * @param array<string, string> $credentials
     * @throws AuthenticationException
     */
    public function login(array $credentials): string
    {
        $user = $this->userRepository->findOneBy(['username' => $credentials['username']]);

        if (!$user || !$this->passwordHasher->isPasswordValid($user, $credentials['password'])) {
            throw new AuthenticationException('Invalid credentials.');
        }

        return $this->jwtManager->create($user);
    }
}