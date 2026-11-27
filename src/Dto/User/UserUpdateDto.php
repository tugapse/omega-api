<?php

namespace App\Dto\User;

use Symfony\Component\Validator\Constraints as Assert;

class UserUpdateDto
{
    #[Assert\Length(min: 3, max: 255)]
    public ?string $username = null;

    #[Assert\Email]
    public ?string $email = null;
}