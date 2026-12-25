<?php

namespace App\Service;

use App\Entity\Package;
use App\Util\Timestamp;

/** The library's files on disk: {root}/{userId}/packages/{packageId}.zip and its picture beside it. */
class PackageStore
{
    public function __construct(private readonly StoragePaths $paths)
    {
    }

    public function zip(Package $package): string
    {
        return $this->dir($package).'/'.$package->getId().'.zip';
    }

    /** Puts a finished zip in place, over the one of the version before. */
    public function put(Package $package, string $zipPath): void
    {
        Files::moveInto($zipPath, $this->zip($package));
    }

    /** Stores the package's picture (JPEG, PNG or WebP, up to 512 KB), replacing the old one. */
    public function savePicture(Package $package, string $bytes): void
    {
        $ext = ThumbnailService::checkedExtension($bytes);
        Files::ensureDir($this->dir($package));
        $this->removePicture($package);
        if (file_put_contents($this->dir($package).'/'.$package->getId().'.'.$ext, $bytes) === false) {
            throw new \RuntimeException('Could not write the picture.');
        }
    }

    /** The picture's file, or null. */
    public function picture(Package $package): ?string
    {
        foreach (ThumbnailService::MIMES as $ext) {
            $file = $this->dir($package).'/'.$package->getId().'.'.$ext;
            if (is_file($file)) {
                return $file;
            }
        }

        return null;
    }

    public function pictureAt(Package $package): ?string
    {
        $path = $this->picture($package);

        return $path === null ? null : Timestamp::fromUnix((int) filemtime($path));
    }

    public function remove(Package $package): void
    {
        $this->removePicture($package);
        if (is_file($this->zip($package))) {
            unlink($this->zip($package));
        }
    }

    private function removePicture(Package $package): void
    {
        if (($picture = $this->picture($package)) !== null) {
            unlink($picture);
        }
    }

    private function dir(Package $package): string
    {
        return $this->paths->userDir($package->getOwnerId()).'/packages';
    }
}
