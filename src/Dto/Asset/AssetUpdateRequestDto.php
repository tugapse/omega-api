<?php

namespace App\Dto\Asset;

use Symfony\Component\Validator\Constraints as Assert;

class AssetUpdateRequestDto
{
    public function __construct(
        #[Assert\NotBlank]
        public readonly ?string $virtual_path = null,
    ) {
    }
}