<?php

namespace App\Dto\Project;

use App\Entity\Embeddable\ProjectSettings;

class ProjectSettingsDto
{
    public string $environment;
    public string $version;

    public function __construct(ProjectSettings $settings)
    {
        $this->environment = $settings->getEnvironment();
        $this->version = $settings->getVersion();
    }
}