<?php

namespace App\Dto\Asset;

use Symfony\Component\Validator\Constraints as Assert;

class AssetTextUpdateDto
{
    public function __construct(
        #[Assert\NotBlank]
        public readonly string $text,
    ) {
    }
}