<?php

namespace App\Dto\AssetCode;

use Symfony\Component\Validator\Constraints as Assert;

class AssetCodeUpdateDto
{
    #[Assert\NotBlank]
    public string $path;

    #[Assert\NotBlank]
    public string $content;
}