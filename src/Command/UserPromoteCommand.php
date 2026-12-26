<?php

namespace App\Command;

use Symfony\Component\Console\Attribute\Argument;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand('app:user:promote', 'Makes an account an admin of this server')]
class UserPromoteCommand
{
    public function __construct(private readonly UserAdmin $admin)
    {
    }

    public function __invoke(SymfonyStyle $io, #[Argument('The account\'s email')] string $email): int
    {
        return $this->admin->set($io, $email, true);
    }
}
