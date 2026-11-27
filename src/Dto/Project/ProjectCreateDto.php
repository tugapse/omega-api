<?php

namespace App\Dto\Project;

use Symfony\Component\Validator\Constraints as Assert;

class ProjectCreateDto
{
    #[Assert\NotBlank]
    #[Assert\Length(min: 3, max: 255)]
    public string $name;

    #[Assert\Length(max: 1000)]
    public ?string $description = null;

    #[Assert\NotBlank]
    #[Assert\Length(max: 100)]
    public string $environment = 'development';

    #[Assert\NotBlank]
    #[Assert\Length(max: 50)]
    public string $version = '1.0.0';
}