<?php

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

#[ORM\Embeddable]
class UserPreferences
{
    #[ORM\Column(type: 'string', length: 50)]
    private string $theme = 'dark';

    #[ORM\Column(type: 'boolean')]
    private bool $notificationsEnabled = true;

    #[ORM\Column(type: 'json')]
    private array $editorSettings = [];

    public function getTheme(): string
    {
        return $this->theme;
    }

    public function setTheme(string $theme): self
    {
        $this->theme = $theme;

        return $this;
    }

    public function isNotificationsEnabled(): bool
    {
        return $this->notificationsEnabled;
    }

    public function setNotificationsEnabled(bool $notificationsEnabled): self
    {
        $this->notificationsEnabled = $notificationsEnabled;

        return $this;
    }

    public function getEditorSettings(): array
    {
        return $this->editorSettings;
    }

    public function setEditorSettings(array $editorSettings): self
    {
        $this->editorSettings = $editorSettings;

        return $this;
    }
}