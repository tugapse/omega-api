<?php

namespace App\Command;

use App\Repository\ProjectRepository;
use App\Service\ProjectTemplateExporter;
use App\Service\ProjectTemplateService;
use Symfony\Component\Console\Attribute\Argument;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Attribute\Option;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand('app:template:export', 'Writes a project as a template for new projects, replacing the template\'s files')]
class TemplateExportCommand
{
    public function __construct(
        private readonly ProjectRepository $projects,
        private readonly ProjectTemplateExporter $exporter,
        private readonly ProjectTemplateService $templates,
    ) {
    }

    public function __invoke(
        SymfonyStyle $io,
        #[Argument('The project\'s id')] string $project,
        #[Argument('The template\'s id (its folder): a-z, 0-9 and -')] string $template,
        #[Option('Name shown in the New project dialog (default: the template\'s, else the project\'s)')] ?string $name = null,
        #[Option('Description shown in the New project dialog')] ?string $description = null,
        #[Option('Where it comes in the list')] ?int $order = null,
        #[Option('"template" or "example"')] ?string $category = null,
        #[Option('The kind of game it starts: "2d", "3d" or "both"')] ?string $dimension = null,
        #[Option('Replace a template that exists')] bool $force = false,
    ): int {
        $source = $this->projects->find($project);
        if ($source === null) {
            $io->error("There is no project '$project'.");

            return Command::FAILURE;
        }
        if ($category !== null && !in_array($category, ProjectTemplateService::CATEGORIES, true)) {
            $io->error('The category is one of: '.implode(', ', ProjectTemplateService::CATEGORIES).'.');

            return Command::INVALID;
        }
        if ($dimension !== null && !in_array($dimension, ProjectTemplateService::DIMENSIONS, true)) {
            $io->error('The dimension is one of: '.implode(', ', ProjectTemplateService::DIMENSIONS).'.');

            return Command::INVALID;
        }
        if (!$force && $this->templates->exists($template)) {
            $io->error("The template '$template' exists. Replace it with --force.");

            return Command::FAILURE;
        }

        $meta = array_filter(
            ['name' => $name, 'description' => $description, 'order' => $order, 'category' => $category, 'dimension' => $dimension],
            fn ($value) => $value !== null,
        );
        try {
            $done = $this->exporter->export($source, $template, $meta);
        } catch (\DomainException $e) {
            $io->error($e->getMessage());

            return Command::FAILURE;
        }
        if ($done['startScene'] === null) {
            $io->warning('The template has no start scene: pick one in the project\'s page.');
        }
        if (!$done['preview']) {
            $io->warning('The template has no preview.jpg: save its start scene in the editor, or add one by hand.');
        }
        $io->success(sprintf('%s: %d files, %.1f MB.', $done['dir'], $done['files'], $done['bytes'] / 1048576));

        return Command::SUCCESS;
    }
}
