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
 *
 * Those imported in the backoffice are in the storage, not with the API's code.
 */
class ProjectTemplateService
{
    public const DEFAULT_TEMPLATE = 'empty';
    /** "example": a finished game to take apart; "template": a starting point. */
    public const CATEGORIES = ['template', 'example'];
    /** What a template is for: 2D games, 3D games, or both (an empty project). */
    public const DIMENSIONS = ['2d', '3d', 'both'];
    private const VALID_ID = '/^[a-z0-9-]+$/D';

    private readonly string $root;
    private readonly ?string $customRoot;

    public function __construct(
        private readonly EntityManagerInterface $em,
        #[Autowire(env: 'default:default_templates_root:TEMPLATES_ROOT')] string $root,
        ?StoragePaths $paths = null,
        private readonly ?TemplateOverrides $overrides = null,
    ) {
        $this->root = rtrim($root, '/');
        $this->customRoot = $paths?->templatesDir();
    }

    /**
     * @param bool $hidden with those an admin hid
     * @return list<array{id: string, name: string, description: ?string, order: int, category: string, dimension: string, preview: bool}>
     */
    public function list(bool $hidden = false): array
    {
        $ids = [];
        foreach (array_filter([$this->root, $this->customRoot]) as $root) {
            foreach (is_dir($root) ? scandir($root) : [] as $id) {
                $ids[$id] = $id;
            }
        }
        $templates = [];
        foreach ($ids as $id) {
            $id = (string) $id; // a folder named with digits only comes back as an int
            if (($template = $this->find($id)) !== null && ($hidden || !($this->overrides?->get($id)['hidden'] ?? false))) {
                $templates[] = $template;
            }
        }
        usort($templates, fn ($a, $b) => [$a['order'], $a['name']] <=> [$b['order'], $b['name']]);

        return $templates;
    }

    /** Where a template is written, whether or not it exists: with those imported in the backoffice, or with the API's own. */
    public function directory(string $id, bool $custom = false): string
    {
        if (!preg_match(self::VALID_ID, $id)) {
            throw new \DomainException("'$id' is not a template id: use a-z, 0-9 and -.");
        }
        if ($custom && $this->customRoot === null) {
            throw new \LogicException('There is no folder for imported templates.');
        }

        return ($custom ? $this->customRoot : $this->root).'/'.$id;
    }

    public function exists(string $id): bool
    {
        return $this->find($id) !== null;
    }

    /** Imported in the backoffice. It comes before one of the API with the same id. */
    public function isCustom(string $id): bool
    {
        return $this->customRoot !== null && self::isTemplate($this->customRoot, $id);
    }

    public function isShipped(string $id): bool
    {
        return self::isTemplate($this->root, $id);
    }

    private static function isTemplate(string $root, string $id): bool
    {
        return preg_match(self::VALID_ID, $id) === 1 && is_file($root.'/'.$id.'/template.json');
    }

    /** The folder a template is read from. */
    private function source(string $id): string
    {
        return $this->directory($id, $this->isCustom($id));
    }

    /** Copies the template's files into the project folder and registers them as assets (not flushed). */
    public function seed(string $templateId, Project $project, string $projectDir): void
    {
        $filesRoot = $this->source($templateId).'/Files';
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
    public function find(string $id): ?array
    {
        $meta = $this->meta($id);
        if ($meta === null) {
            return null;
        }
        $meta = [...$meta, ...($this->overrides?->get($id) ?? [])];

        return [
            'id' => $id,
            'name' => (string) ($meta['name'] ?? $id),
            'description' => ($meta['description'] ?? '') === '' ? null : (string) $meta['description'],
            'order' => (int) ($meta['order'] ?? 0),
            'category' => in_array($meta['category'] ?? null, self::CATEGORIES, true) ? $meta['category'] : 'template',
            'dimension' => in_array($meta['dimension'] ?? null, self::DIMENSIONS, true) ? $meta['dimension'] : '3d',
            'preview' => is_file($this->source($id).'/preview.jpg'),
        ];
    }

    /** template.json with its keys in lower case, or null when there is no such template. */
    private function meta(string $id): ?array
    {
        if (!$this->isCustom($id) && !$this->isShipped($id)) {
            return null;
        }

        return array_change_key_case(json_decode((string) file_get_contents($this->source($id).'/template.json'), true) ?: [], CASE_LOWER);
    }

    /** The template's picture (`<id>/preview.jpg`), or null. */
    public function previewPath(string $id): ?string
    {
        if (!$this->exists($id)) {
            return null;
        }
        $path = $this->source($id).'/preview.jpg';

        return is_file($path) ? $path : null;
    }
}
