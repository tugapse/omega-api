<?php

namespace App\Entity;

use App\Repository\PackageInstallRepository;
use App\Util\Timestamp;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * Table "PackageInstalls": a package put in a project, and which asset each
 * of its files became, so a new version changes those files wherever they are.
 */
#[ORM\Entity(repositoryClass: PackageInstallRepository::class)]
#[ORM\Table(name: 'PackageInstalls')]
#[ORM\UniqueConstraint(name: 'IX_PackageInstalls_ProjectId_PackageId', columns: ['ProjectId', 'PackageId'])]
class PackageInstall
{
    #[ORM\Id]
    #[ORM\Column(name: 'Id', length: 36)]
    private string $id;

    #[ORM\ManyToOne(targetEntity: Project::class)]
    #[ORM\JoinColumn(name: 'ProjectId', referencedColumnName: 'Id', nullable: false, onDelete: 'CASCADE')]
    private Project $project;

    #[ORM\ManyToOne(targetEntity: Package::class)]
    #[ORM\JoinColumn(name: 'PackageId', referencedColumnName: 'Id', nullable: false, onDelete: 'CASCADE')]
    private Package $package;

    #[ORM\Column(name: 'Version', type: 'integer')]
    private int $version = 0;

    /** The name of its folder, under Packages/ and Scripts/Packages/. */
    #[ORM\Column(name: 'Folder', length: 150)]
    private string $folder;

    /** Asset id in the project by the file's key in the package, as JSON. */
    #[ORM\Column(name: 'Files', type: 'text')]
    private string $files = '{}';

    #[ORM\Column(name: 'InstalledAt', length: 40)]
    private string $installedAt;

    public function __construct(Project $project, Package $package)
    {
        $this->id = Uuid::v4()->toRfc4122();
        $this->project = $project;
        $this->package = $package;
    }

    public function getId(): string
    {
        return $this->id;
    }

    public function getPackage(): Package
    {
        return $this->package;
    }

    public function getVersion(): int
    {
        return $this->version;
    }

    public function getFolder(): string
    {
        return $this->folder;
    }

    /** @return array<string, string> asset id by file key */
    public function getFiles(): array
    {
        return json_decode($this->files, true) ?: [];
    }

    /** @param array<string, string> $files asset id by file key */
    public function set(int $version, string $folder, array $files): void
    {
        $this->version = $version;
        $this->folder = $folder;
        $this->files = json_encode((object) $files);
        $this->installedAt = Timestamp::now();
    }

    public function getInstalledAt(): string
    {
        return $this->installedAt;
    }
}
