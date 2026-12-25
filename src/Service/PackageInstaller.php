<?php

namespace App\Service;

use App\Entity\Asset;
use App\Entity\Package;
use App\Entity\PackageInstall;
use App\Entity\Project;
use App\Repository\PackageInstallRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Uid\Uuid;

/**
 * Puts a package's files in a project, or brings the ones it has to the
 * library's version. Files get new ids and the references between them
 * follow; an update keeps the ids and the places the files have now, so what
 * the project uses goes on working.
 */
class PackageInstaller
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly PackageInstallRepository $installs,
        private readonly PackageStore $store,
        private readonly AssetService $assets,
        private readonly ThumbnailService $thumbnails,
        private readonly StoragePaths $paths,
        private readonly QuotaService $quotas,
    ) {
    }

    /** @return PackageInstall[] the packages whose files the project still has */
    public function listFor(Project $project): array
    {
        $live = $this->liveAssets($project);

        return array_values(array_filter(
            $this->installs->findByProject($project->getId()),
            static fn (PackageInstall $install) => array_intersect_key(array_flip($install->getFiles()), $live) !== [],
        ));
    }

    /** @return array{install: PackageInstall, added: int, updated: int, scripts: bool} */
    public function install(Package $package, Project $project): array
    {
        $live = $this->liveAssets($project);
        $install = $this->installs->findOne($project->getId(), $package->getId());
        /** @var array<string, Asset> $present by file key */
        $present = [];
        foreach ($install?->getFiles() ?? [] as $key => $assetId) {
            if (isset($live[$assetId])) {
                $present[$key] = $live[$assetId];
            }
        }
        $folder = $present === [] ? $this->freeFolder($package, $project, $live) : $install->getFolder();

        $temp = sys_get_temp_dir().'/omega-install-'.bin2hex(random_bytes(8));
        try {
            $files = $this->unpack($package, $project, $folder, $present, $temp);
            $install ??= new PackageInstall($project, $package);
            $this->commit($project, $files, function (array $ids) use ($install, $package, $folder): void {
                $install->set($package->getVersion(), $folder, $ids);
                $this->em->persist($install);
            });
        } finally {
            Files::removeTree($temp);
        }

        return [
            'install' => $install,
            'added' => count(array_filter($files, static fn (array $f) => $f['asset'] === null)),
            'updated' => count(array_filter($files, static fn (array $f) => $f['asset'] !== null)),
            'scripts' => array_filter($files, static fn (array $f) => $f['script']) !== [],
        ];
    }

    /** A copy of a project has the packages of the original, and gets their updates too. */
    public function copyInstalls(Project $from, Project $to): void
    {
        $pathOf = array_map(static fn (Asset $a) => $a->getVirtualPath(), $this->liveAssets($from));
        $copyAt = [];
        foreach ($this->liveAssets($to) as $id => $asset) {
            $copyAt[$asset->getVirtualPath()] = $id;
        }
        foreach ($this->installs->findByProject($from->getId()) as $install) {
            $files = [];
            foreach ($install->getFiles() as $key => $id) {
                if (isset($pathOf[$id], $copyAt[$pathOf[$id]])) {
                    $files[$key] = $copyAt[$pathOf[$id]];
                }
            }
            if ($files !== []) {
                $copy = new PackageInstall($to, $install->getPackage());
                $copy->set($install->getVersion(), $install->getFolder(), $files);
                $this->em->persist($copy);
            }
        }
        $this->em->flush();
    }

    /** @return array<string, Asset> by id */
    private function liveAssets(Project $project): array
    {
        $live = [];
        foreach ($this->assets->listFor($project) as $asset) {
            $live[$asset->getId()] = $asset;
        }

        return $live;
    }

    /** The package's name, or "name (1)"… when the project has something in a folder of that name. @param array<string, Asset> $live */
    private function freeFolder(Package $package, Project $project, array $live): string
    {
        $name = PackageLayout::folderName($package->getName());
        $paths = [...array_map(static fn (Asset $a) => $a->getVirtualPath(), array_values($live)), ...array_map(static fn (string $f) => $f.'/', $this->assets->folderPaths($project))];
        for ($i = 0; ; ++$i) {
            $folder = $i === 0 ? $name : "$name ($i)";
            $taken = array_filter($paths, static fn (string $path) => stripos($path, PackageLayout::target($folder, true, '')) === 0
                || stripos($path, PackageLayout::target($folder, false, '')) === 0);
            if ($taken === []) {
                return $folder;
            }
        }
    }

    /**
     * Takes the files out of the zip into $temp, with their references already
     * to the project's assets. Everything that can go wrong with them does so here.
     *
     * @param array<string, Asset> $present
     * @return list<array{key: string, id: string, asset: ?Asset, script: bool, path: string, type: string, temp: string, size: int, sha256: string, picture: ?string}>
     */
    private function unpack(Package $package, Project $project, string $folder, array $present, string $temp): array
    {
        if (!is_file($this->store->zip($package))) {
            throw new NotFoundHttpException('The package has no files in the storage.');
        }
        $zip = ZipEntries::open($this->store->zip($package));
        try {
            $manifest = json_decode((string) ZipEntries::read($zip, 'manifest.json', ProjectTransferService::MAX_MANIFEST_BYTES), true);
            if (!is_array($manifest) || ($manifest['format'] ?? null) !== PackageLibrary::FORMAT || !is_array($manifest['files'] ?? null)) {
                throw new BadRequestHttpException('The package cannot be read.');
            }
            $ids = [];
            foreach ($manifest['files'] as $entry) {
                $ids[strtolower($entry['id'])] = isset($present[$entry['key']]) ? $present[$entry['key']]->getId() : Uuid::v4()->toRfc4122();
            }
            $rewrite = static fn (string $text): string => AssetUris::replace($text, static fn (string $id, string $slashes) => 'asset:'.$slashes.($ids[strtolower($id)] ?? $id));

            $files = [];
            $remaining = PackageLibrary::MAX_BYTES;
            $growth = 0;
            foreach ($manifest['files'] as $i => $entry) {
                $path = AssetService::validPath(PackageLayout::target($folder, (bool) $entry['script'], $entry['path']));
                $written = ZipEntries::extract($zip, 'files/'.$entry['id'], "$temp/$i", AssetTypes::isText($path) ? $rewrite : null, $remaining);
                if ($written === null) {
                    throw new BadRequestHttpException("The package has no '{$entry['path']}'.");
                }
                $asset = $present[$entry['key']] ?? null;
                $this->quotas->assertAssetSizeAllowed($written['size']);
                $growth += $written['size'] - ($asset?->getSizeBytes() ?? 0);
                $files[] = [
                    'key' => $entry['key'],
                    'id' => $ids[strtolower($entry['id'])],
                    'asset' => $asset,
                    'script' => (bool) $entry['script'],
                    'path' => $path,
                    'type' => AssetTypes::isValidAssetType($entry['type']) ? $entry['type'] : AssetTypes::assetType($path),
                    'temp' => "$temp/$i",
                    'size' => $written['size'],
                    'sha256' => $written['sha256'],
                    'picture' => isset($entry['thumbnail']) ? ZipEntries::read($zip, $entry['thumbnail'], ThumbnailService::MAX_BYTES) : null,
                ];
            }
            $this->quotas->assertCanStoreBytes($project->getOwnerId(), $growth);

            return $files;
        } finally {
            $zip->close();
        }
    }

    /**
     * Puts the unpacked files in the project. Files that were just added go away again when the rows cannot be saved.
     *
     * @param callable(array<string, string>): void $record told the asset id of each file key
     */
    private function commit(Project $project, array $files, callable $record): void
    {
        $dir = $this->paths->projectDir($project->getOwnerId(), $project->getId());
        $added = [];
        $ids = [];
        try {
            foreach ($files as $file) {
                $asset = $file['asset'];
                if ($asset === null) {
                    $path = $this->assets->availablePath($project, $file['path']);
                    $target = AssetService::resolveInside($dir, $path);
                    $added[] = $target;
                    $asset = new Asset($project, $path, $file['type'], AssetTypes::safeMimeType($path, $file['temp']), $file['id']);
                    $this->em->persist($asset);
                } else {
                    $target = $this->assets->filePath($asset);
                }
                Files::moveInto($file['temp'], $target);
                $asset->setContentInfo($file['size'], $file['sha256']);
                $asset->touch();
                $ids[$file['key']] = $asset->getId();
            }
            $record($ids);
            $this->em->flush();
        } catch (\Throwable $e) {
            foreach ($added as $target) {
                if (is_file($target)) {
                    unlink($target);
                    Files::removeEmptyParents(dirname($target), $dir);
                }
            }
            throw $e;
        }
        foreach ($files as $file) {
            $asset = $file['asset'] ?? $this->assets->find($project, $file['id']);
            if ($file['picture'] !== null && $asset !== null && ThumbnailService::supports($asset)) {
                $this->thumbnails->save($asset, $file['picture']);
            }
        }
    }
}
