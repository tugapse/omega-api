<?php

namespace App\Dto\Project;

use App\Entity\Project;

class ProjectResponseDto
{
    public string $id;
    public string $slug;
    public string $name;
    public ?string $description;
    public string $status;
    public ProjectSettingsDto $settings;
    public \DateTimeImmutable $createdAt;
    public \DateTimeImmutable $updatedAt;

    public function __construct(Project $project)
    {
        $this->id = $project->getId();
        $this->slug = $project->getSlug();
        $this->name = $project->getName();
        $this->description = $project->getDescription();
        $this->status = $project->getStatus();
        $this->settings = new ProjectSettingsDto($project->getSettings());
        $this->createdAt = $project->getCreatedAt();
        $this->updatedAt = $project->getUpdatedAt();
    }
}