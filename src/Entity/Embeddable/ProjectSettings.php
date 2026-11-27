<?php

namespace App\Entity\Embeddable;

use Doctrine\ORM\Mapping as ORM;

#[ORM\Embeddable]
class ProjectSettings
{
    #[ORM\Column(type: 'string', length: 100)]
    private string $environment = 'development';

    #[ORM\Column(type: 'string', length: 50)]
    private string $version = '1.0.0';

    public function getEnvironment(): string
    {
        return $this->environment;
    }

    public function setEnvironment(string $environment): self
    {
        $this->environment = $environment;
        return $this;
    }

    public function getVersion(): string
    {
        return $this->version;
    }

    public function setVersion(string $version): self
    {
        $this->version = $version;
        return $this;
    }
}