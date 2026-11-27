<?php

namespace App\Dto\Asset;

use Symfony\Component\Validator\Constraints as Assert;

class AssetCreateDto
{
    #[Assert\NotBlank]
    #[Assert\Length(min: 1, max: 255)]
    public string $name;

    #[Assert\NotBlank]
    #[Assert\Length(min: 1, max: 50)]
    public string $type;

    public ?string $description = null;

    /**
     * The raw content of the asset file.
     * For text-based assets, this will be a string.
     * For binary assets, this will be handled by the controller/service layer,
     * potentially as a base64 encoded string or a stream resource.
     */
    public ?string $content = null;
}