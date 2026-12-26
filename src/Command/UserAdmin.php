<?php

namespace App\Command;

use App\Repository\UserRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Style\SymfonyStyle;

/** What app:user:promote and app:user:demote share. */
final class UserAdmin
{
    public function __construct(
        private readonly UserRepository $users,
        private readonly EntityManagerInterface $em,
    ) {
    }

    public function set(SymfonyStyle $io, string $email, bool $admin): int
    {
        $user = $this->users->findOneBy(['email' => $email]);
        if ($user === null) {
            $io->error("There is no account with the email '$email'.");

            return Command::FAILURE;
        }
        $user->setAdmin($admin);
        $this->em->flush();
        $io->success($admin
            ? "{$user->getUsername()} is an admin: sign in at /api/admin with that username."
            : "{$user->getUsername()} is not an admin.");

        return Command::SUCCESS;
    }
}
