<?php

namespace App\Dto\AssetCode;

use Symfony\Component\Validator\Constraints as Assert;

class AssetCodeCreateDto
{
    #[Assert\NotBlank]
    #[Assert\Type('string')]
    public string $path;

    #[Assert\Type('string')]
    public ?string $template = null;
}