<?php

namespace App\Dto\User;

use Symfony\Component\Validator\Constraints as Assert;

class UserPreferencesDto
{
    #[Assert\NotBlank]
    #[Assert\Choice(choices: ['light', 'dark'])]
    public ?string $theme = null;

    #[Assert\NotNull]
    #[Assert\Type('bool')]
    public ?bool $notificationsEnabled = null;

    #[Assert\NotNull]
    #[Assert\Type('array')]
    public ?array $editorSettings = null;
}