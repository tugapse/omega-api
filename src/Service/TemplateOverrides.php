<?php

namespace App\Service;

/**
 * What an admin changed about a template without touching its files: those that come with the API
 * are part of its code. Kept in the settings, one entry per template.
 */
class TemplateOverrides
{
    private const SETTING_PREFIX = 'template.';

    public function __construct(private readonly Settings $settings)
    {
    }

    /** @return array{name?: string, description?: string, order?: int, category?: string, dimension?: string, hidden?: bool} */
    public function get(string $templateId): array
    {
        $value = $this->settings->get(self::SETTING_PREFIX.$templateId);

        return $value === null ? [] : (json_decode($value, true) ?: []);
    }

    /** @param array<string, mixed> $changes added to those there are */
    public function change(string $templateId, array $changes): void
    {
        $this->settings->set(
            self::SETTING_PREFIX.$templateId,
            json_encode([...$this->get($templateId), ...$changes], JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
        );
    }

    public function forget(string $templateId): void
    {
        $this->settings->set(self::SETTING_PREFIX.$templateId, null);
    }
}
