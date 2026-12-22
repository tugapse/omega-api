<?php

namespace App\Service;

use App\Entity\Asset;
use App\Entity\Project;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Project templates (templates/projects/<id>/): metadata in template.json and
 * the files to copy under Files/. Seeding copies the files into the project,
 * creates one Asset per file and rewrites project://<path> references in text
 * files to the new asset://<id>.
 */
class ProjectTemplateService
{
    public const DEFAULT_TEMPLATE = 'empty';
    /** "example": a finished game to take apart; "template": a starting point. */
    public const CATEGORIES = ['template', 'example'];
    /** What a template is for: 2D games, 3D games, or both (an empty project). */
    public const DIMENSIONS = ['2d', '3d', 'both'];
    private const VALID_ID = '/^[a-z0-9-]+$/';

    private readonly string $root;

    public function __construct(
        private readonly EntityManagerInterface $em,
        #[Autowire(env: 'default:default_templates_root:TEMPLATES_ROOT')] string $root,
    ) {
        $this->root = rtrim($root, '/');
    }

    /** @return list<array{id: string, name: string, description: ?string, order: int, category: string, dimension: string, preview: bool}> */
    public function list(): array
    {
        if (!is_dir($this->root)) {
            return [];
        }
        $templates = [];
        foreach (scandir($this->root) as $id) {
            if ($id[0] !== '.' && ($meta = $this->read($id)) !== null) {
                $templates[] = $meta;
            }
        }
        usort($templates, fn ($a, $b) => [$a['order'], $a['name']] <=> [$b['order'], $b['name']]);

        return $templates;
    }

    /** A template's folder, whether or not it exists. */
    public function directory(string $id): string
    {
        if (!preg_match(self::VALID_ID, $id)) {
            throw new \DomainException("'$id' is not a template id: use a-z, 0-9 and -.");
        }

        return $this->root.'/'.$id;
    }

    public function exists(string $id): bool
    {
        return $this->read($id) !== null;
    }

    /** Copies the template's files into the project folder and registers them as assets (not flushed). */
    public function seed(string $templateId, Project $project, string $projectDir): void
    {
        $filesRoot = $this->root.'/'.$templateId.'/Files';
        if (!is_dir($filesRoot)) {
            return;
        }

        $files = [];
        $iterator = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($filesRoot, \FilesystemIterator::SKIP_DOTS));
        foreach ($iterator as $file) {
            if ($file->isFile()) {
                $files[] = [$file->getPathname(), substr($file->getPathname(), strlen($filesRoot) + 1)];
            }
        }
        sort($files);

        // Ids first, so text files can point at files that are copied after them.
        $ids = [];
        foreach ($files as [, $virtualPath]) {
            $ids[$virtualPath] = \Symfony\Component\Uid\Uuid::v4()->toRfc4122();
        }

        foreach ($files as [$source, $virtualPath]) {
            $bytes = file_get_contents($source);
            if (AssetTypes::isText($virtualPath)) {
                $bytes = $this->rewriteProjectUris($bytes, $ids, $virtualPath);
            }

            $target = $projectDir.'/'.$virtualPath;
            Files::ensureDir(dirname($target));
            if (file_put_contents($target, $bytes) === false) {
                throw new \RuntimeException("Could not write '$target'.");
            }

            $asset = new Asset($project, $virtualPath, AssetTypes::assetType($virtualPath), AssetTypes::mimeType($virtualPath), $ids[$virtualPath]);
            $asset->setContentInfo(strlen($bytes), hash('sha256', $bytes));
            $this->em->persist($asset);
        }

        $startScene = $this->meta($templateId)['startscene'] ?? null;
        if ($startScene !== null) {
            $project->setStartScene($ids[$startScene] ?? throw new \RuntimeException("Template '$templateId' starts in a missing scene '$startScene'."));
        }
    }

    /** @param array<string, string> $ids */
    private function rewriteProjectUris(string $text, array $ids, string $file): string
    {
        return ProjectUris::replace($text, fn (string $path) => isset($ids[$path])
            ? 'asset://'.$ids[$path]
            : throw new \RuntimeException("Template file '$file' references missing file 'project://$path'."));
    }

    /** @return array{id: string, name: string, description: ?string, order: int, category: string, dimension: string, preview: bool}|null */
    private function read(string $id): ?array
    {
        $meta = $this->meta($id);
        if ($meta === null) {
            return null;
        }

        return [
            'id' => $id,
            'name' => (string) ($meta['name'] ?? $id),
            'description' => isset($meta['description']) ? (string) $meta['description'] : null,
            'order' => (int) ($meta['order'] ?? 0),
            'category' => in_array($meta['category'] ?? null, self::CATEGORIES, true) ? $meta['category'] : 'template',
            'dimension' => in_array($meta['dimension'] ?? null, self::DIMENSIONS, true) ? $meta['dimension'] : '3d',
            'preview' => is_file($this->root.'/'.$id.'/preview.jpg'),
        ];
    }

    /** template.json with its keys in lower case, or null when there is no such template. */
    private function meta(string $id): ?array
    {
        $file = $this->root.'/'.$id.'/template.json';
        if (!preg_match(self::VALID_ID, $id) || !is_file($file)) {
            return null;
        }

        return array_change_key_case(json_decode((string) file_get_contents($file), true) ?: [], CASE_LOWER);
    }

    /** The template's picture (`<id>/preview.jpg`), or null. */
    public function previewPath(string $id): ?string
    {
        if ($this->read($id) === null) {
            return null;
        }
        $path = $this->root.'/'.$id.'/preview.jpg';

        return is_file($path) ? $path : null;
    }
}
