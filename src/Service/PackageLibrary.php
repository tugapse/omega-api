<?php

namespace App\Service;

use App\Entity\Asset;
use App\Entity\Package;
use App\Entity\Project;
use App\Entity\User;
use App\Repository\PackageInstallRepository;
use App\Repository\PackageRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/**
 * The user's library of packages: made from assets of a project, kept in a
 * zip (manifest.json, files/, thumbnails/), and put in others by
 * PackageInstaller. A package does not change with the project it came from.
 */
class PackageLibrary
{
    public const FORMAT = 'omega-package';
    public const FORMAT_VERSION = 1;
    public const MAX_FILES = 5000;
    public const MAX_BYTES = 250 * 1024 * 1024; // 250 MiB

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly PackageRepository $packages,
        private readonly PackageInstallRepository $installs,
        private readonly PackageStore $store,
        private readonly AssetService $assets,
        private readonly ThumbnailService $thumbnails,
        private readonly QuotaService $quotas,
    ) {
    }

    /** @return Package[] */
    public function listFor(User $user): array
    {
        return $this->packages->findByOwner($user->getId());
    }

    public function find(User $user, string $packageId): ?Package
    {
        return $this->packages->findOwned($packageId, $user->getId());
    }

    /** @param string[] $assetIds files of the project */
    public function create(User $owner, Project $project, array $assetIds, string $name, ?string $description): Package
    {
        $this->checkName($owner->getId(), $name, null);
        $package = new Package($owner, $name, $description);
        $this->em->persist($package);
        $this->pack($package, $project, $assetIds);

        return $package;
    }

    /**
     * Replaces the package's files with these: its next version. Projects that have it keep theirs until they are updated.
     *
     * @param string[] $assetIds files of the project
     */
    public function publish(Package $package, Project $project, array $assetIds, ?string $description): void
    {
        if ($description !== null) {
            $package->describe($package->getName(), $description);
        }
        $this->pack($package, $project, $assetIds);
    }

    public function describe(Package $package, ?string $name, ?string $description): void
    {
        if ($name !== null) {
            $this->checkName($package->getOwnerId(), $name, $package);
        }
        $package->describe($name ?? $package->getName(), $description ?? $package->getDescription());
        $this->em->flush();
    }

    /** Takes it out of the library; the files projects already have stay there. */
    public function delete(Package $package): void
    {
        $this->store->remove($package);
        $this->em->remove($package);
        $this->em->flush();
    }

    private function checkName(string $ownerId, string $name, ?Package $self): void
    {
        $other = $this->packages->findByName($ownerId, $name);
        if ($other !== null && $other !== $self) {
            throw new ConflictHttpException("The library already has a package named '{$other->getName()}'.");
        }
    }

    /** @param string[] $assetIds */
    private function pack(Package $package, Project $project, array $assetIds): void
    {
        $assets = $this->chosen($project, $assetIds);
        $size = array_sum(array_map(static fn (Asset $a) => $a->getSizeBytes(), $assets));
        if ($size > self::MAX_BYTES) {
            throw new BadRequestHttpException('The package is too large: at most '.(self::MAX_BYTES / 1048576).' MB.');
        }

        // A new version made where the package is installed: its files are the ones the library knows.
        $install = $this->installs->findOne($project->getId(), $package->getId());
        $keys = array_flip($install?->getFiles() ?? []);
        $layout = PackageLayout::pack(array_map(static fn (Asset $a) => $a->getVirtualPath(), $assets), $install?->getFolder());

        $zipPath = (string) tempnam(sys_get_temp_dir(), 'omega-package');
        try {
            $this->writeZip($zipPath, $package, $assets, $layout, $keys);
            $stored = (int) filesize($zipPath);
            $this->quotas->assertCanStoreBytes($package->getOwnerId(), $stored - $package->getStoredBytes());

            $types = array_count_values(array_map(static fn (Asset $a) => $a->getAssetType(), array_values($assets)));
            arsort($types);
            $package->setContents($project->getId(), $types, $size, $stored);
            // The project the version was made in has it already.
            $install?->set($package->getVersion(), $install->getFolder(), array_flip(array_map(static fn (string $id) => $keys[$id] ?? $id, array_combine(array_keys($assets), array_keys($assets)))));
            $this->em->flush();
            $this->store->put($package, $zipPath);
        } finally {
            if (is_file($zipPath)) {
                unlink($zipPath);
            }
        }
    }

    /**
     * @param string[] $assetIds
     * @return array<string, Asset> by id
     */
    private function chosen(Project $project, array $assetIds): array
    {
        $wanted = array_fill_keys(array_map(strtolower(...), $assetIds), true);
        if (count($wanted) > self::MAX_FILES) {
            throw new BadRequestHttpException('The package has too many files: at most '.self::MAX_FILES.'.');
        }
        $chosen = [];
        foreach ($this->assets->listFor($project) as $asset) {
            if (!isset($wanted[$asset->getId()])) {
                continue;
            }
            if (!$this->assets->hasFile($asset)) {
                throw new BadRequestHttpException("'{$asset->getVirtualPath()}' has no file in the storage.");
            }
            if ($asset->getSizeBytes() > ZipEntries::MAX_SINGLE_FILE_BYTES) {
                throw new BadRequestHttpException("'{$asset->getVirtualPath()}' is too large for a package: at most ".(ZipEntries::MAX_SINGLE_FILE_BYTES / 1048576).' MB.');
            }
            $chosen[$asset->getId()] = $asset;
        }
        if (count($chosen) !== count($wanted)) {
            throw new BadRequestHttpException('Some of the files are not in the project any more.');
        }

        return $chosen;
    }

    /**
     * @param array<string, Asset> $assets
     * @param array<string, array{script: bool, path: string}> $layout
     * @param array<string, string> $keys what the library calls each asset it knows
     */
    private function writeZip(string $zipPath, Package $package, array $assets, array $layout, array $keys): void
    {
        $zip = new \ZipArchive();
        if ($zip->open($zipPath, \ZipArchive::OVERWRITE) !== true) {
            throw new \RuntimeException('Could not create the zip.');
        }
        $files = [];
        foreach ($assets as $id => $asset) {
            // `id` is how the files' texts name it; `key` is the same in every version of the package.
            $entry = ['key' => $keys[$id] ?? $id, 'id' => $id, 'type' => $asset->getAssetType()] + $layout[$id];
            $zip->addFile($this->assets->filePath($asset), 'files/'.$id);
            if (($thumbnail = $this->thumbnails->path($asset)) !== null) {
                $entry['thumbnail'] = 'thumbnails/'.$id;
                $zip->addFile($thumbnail, $entry['thumbnail']);
            }
            $files[] = $entry;
        }
        $zip->addFromString('manifest.json', json_encode([
            'format' => self::FORMAT,
            'version' => self::FORMAT_VERSION,
            'name' => $package->getName(),
            'files' => $files,
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
        if (!$zip->close()) {
            throw new \RuntimeException('Could not write the zip.');
        }
    }
}
