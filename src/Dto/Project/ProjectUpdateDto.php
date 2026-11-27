<?php

namespace App\Dto\Project;

use Symfony\Component\Validator\Constraints as Assert;

class ProjectUpdateDto
{
    #[Assert\Length(min: 3, max: 255)]
    public ?string $name = null;

    #[Assert\Length(max: 1000)]
    public ?string $description = null;

    #[Assert\Length(max: 100)]
    public ?string $environment = null;

    #[Assert\Length(max: 50)]
    public ?string $version = null;
}