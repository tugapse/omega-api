<?php

namespace App\Command;

use App\Service\ProjectTemplateImporter;
use App\Service\ProjectTemplateService;
use Symfony\Component\Console\Attribute\Argument;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Attribute\Option;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

#[AsCommand('app:template:import', 'Makes an example for new projects from a project exported by the editor (.omega.zip)')]
class TemplateImportCommand
{
    public function __construct(
        private readonly ProjectTemplateImporter $importer,
        private readonly ProjectTemplateService $templates,
    ) {
    }

    public function __invoke(
        SymfonyStyle $io,
        #[Argument('The exported project (.omega.zip)')] string $file,
        #[Argument('The template\'s id (its folder): a-z, 0-9 and - (default: from the project\'s name)')] ?string $template = null,
        #[Option('Name shown in the New project dialog (default: the template\'s, else the project\'s)')] ?string $name = null,
        #[Option('Description shown in the New project dialog')] ?string $description = null,
        #[Option('Where it comes in the list')] ?int $order = null,
        #[Option('"template" or "example" (default: the template\'s, else "example")')] ?string $category = null,
        #[Option('The kind of game it starts: "2d", "3d" or "both" (default: the project\'s)')] ?string $dimension = null,
        #[Option('Replace a template that exists')] bool $force = false,
        #[Option('Import it even when files refer to assets the project no longer has')] bool $allowMissing = false,
    ): int {
        $meta = ['name' => $name, 'description' => $description, 'order' => $order, 'category' => $category, 'dimension' => $dimension];
        if (($error = TemplateIo::invalid($meta)) !== null) {
            $io->error($error);

            return Command::INVALID;
        }
        try {
            $template ??= $this->importer->defaultId($file);
            if ($template === '') {
                $io->error('Give the template an id: the project\'s name has no letters for one.');

                return Command::INVALID;
            }
            if (!$force && $this->templates->exists($template)) {
                $io->error("The template '$template' exists. Replace it with --force.");

                return Command::FAILURE;
            }
            $done = $this->importer->import($file, $template, array_filter($meta, static fn ($value) => $value !== null), $allowMissing);
        } catch (\DomainException|BadRequestHttpException $e) {
            $io->error($e->getMessage());

            return Command::FAILURE;
        }
        TemplateIo::report($io, $done);

        return Command::SUCCESS;
    }
}
