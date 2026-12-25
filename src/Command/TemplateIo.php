<?php

namespace App\Command;

use App\Service\ProjectTemplateService;
use Symfony\Component\Console\Style\SymfonyStyle;

/** What the commands that write templates share: checking the options and telling what was done. */
final class TemplateIo
{
    /** @param array{category: ?string, dimension: ?string} $meta @return ?string what is wrong with the options */
    public static function invalid(array $meta): ?string
    {
        if ($meta['category'] !== null && !in_array($meta['category'], ProjectTemplateService::CATEGORIES, true)) {
            return 'The category is one of: '.implode(', ', ProjectTemplateService::CATEGORIES).'.';
        }
        if ($meta['dimension'] !== null && !in_array($meta['dimension'], ProjectTemplateService::DIMENSIONS, true)) {
            return 'The dimension is one of: '.implode(', ', ProjectTemplateService::DIMENSIONS).'.';
        }

        return null;
    }

    /** @param array{dir: string, files: int, bytes: int, startScene: ?string, preview: bool, missing: string[]} $done */
    public static function report(SymfonyStyle $io, array $done): void
    {
        if ($done['missing'] !== []) {
            $io->warning("Some files refer to assets the project no longer has:\n- ".implode("\n- ", $done['missing']));
        }
        if ($done['startScene'] === null) {
            $io->warning('The template has no start scene: pick one in the project\'s page.');
        }
        if (!$done['preview']) {
            $io->warning('The template has no preview.jpg: save its start scene in the editor, or add one by hand.');
        }
        $io->success(sprintf('%s: %d files, %.1f MB.', $done['dir'], $done['files'], $done['bytes'] / 1048576));
    }
}
