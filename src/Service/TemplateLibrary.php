<?php

namespace App\Service;

/** The templates as an admin sees and changes them in the backoffice. */
class TemplateLibrary
{
    public function __construct(
        private readonly ProjectTemplateService $templates,
        private readonly ProjectTemplateImporter $importer,
        private readonly TemplateOverrides $overrides,
    ) {
    }

    /** @return list<array<string, mixed>> hidden ones too */
    public function list(): array
    {
        return array_map($this->describe(...), $this->templates->list(hidden: true));
    }

    /** @return array<string, mixed>|null */
    public function find(string $id): ?array
    {
        $template = $this->templates->find($id);

        return $template === null ? null : $this->describe($template);
    }

    /** What the zip of a project says, to fill in the form before importing it. */
    public function inspect(string $zipPath): array
    {
        $found = $this->importer->describe($zipPath);

        return [...$found, 'exists' => $found['id'] !== '' && $this->templates->exists($found['id'])];
    }

    /**
     * Makes a template, or replaces the one with this id. What is not in $meta stays as it was.
     *
     * @param array<string, mixed> $meta
     * @return string[] the references to assets the project no longer has, when they are allowed
     */
    public function import(string $zipPath, string $id, array $meta, bool $replace, bool $allowMissing): array
    {
        $before = $this->templates->find($id);
        if ($before !== null && !$replace) {
            throw new \DomainException("The template '$id' exists. Choose to replace it, or give this one another id.");
        }
        $kept = $before === null ? [] : array_intersect_key($before, array_flip(['name', 'description', 'order', 'category', 'dimension']));
        $done = $this->importer->import($zipPath, $id, [...$kept, ...$meta], $allowMissing, custom: true);
        $this->overrides->forget($id); // its values are in the new template.json

        return $done['missing'];
    }

    /** @param array<string, mixed> $changes */
    public function update(string $id, array $changes): void
    {
        if (($changes['hidden'] ?? false) && $id === ProjectTemplateService::DEFAULT_TEMPLATE) {
            throw new \DomainException('This template is the one a project starts with when none is chosen: it cannot be hidden.');
        }
        $this->overrides->change($id, $changes);
    }

    /** Only imported ones: those that come with the API are part of its code. */
    public function delete(string $id): void
    {
        if (!$this->templates->isCustom($id)) {
            throw new \DomainException('This template comes with the API: hide it instead.');
        }
        Files::removeTree($this->templates->directory($id, custom: true));
        $this->overrides->forget($id);
    }

    private function describe(array $template): array
    {
        return [
            ...$template,
            'hidden' => $this->overrides->get($template['id'])['hidden'] ?? false,
            'custom' => $this->templates->isCustom($template['id']),
            'replacesShipped' => $this->templates->isCustom($template['id']) && $this->templates->isShipped($template['id']),
        ];
    }
}
