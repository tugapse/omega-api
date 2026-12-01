<?php

namespace App\Entity;

use App\Repository\AssetRepository;
use App\Util\Timestamp;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/** Same table as omega-api-cs: "Assets", one row per file in the project folder. */
#[ORM\Entity(repositoryClass: AssetRepository::class)]
#[ORM\Table(name: 'Assets')]
#[ORM\UniqueConstraint(name: 'IX_Assets_ProjectId_VirtualPath', columns: ['ProjectId', 'VirtualPath'])]
class Asset
{
    #[ORM\Id]
    #[ORM\Column(name: 'Id', length: 36)]
    private string $id;

    #[ORM\ManyToOne(targetEntity: Project::class)]
    #[ORM\JoinColumn(name: 'ProjectId', referencedColumnName: 'Id', nullable: false, onDelete: 'CASCADE')]
    private Project $project;

    #[ORM\Column(name: 'Filename', length: 255)]
    private string $filename;

    // 700 keeps the (ProjectId, VirtualPath) unique index under MySQL's 3072-byte key limit in utf8mb4.
    #[ORM\Column(name: 'VirtualPath', length: 700)]
    private string $virtualPath;

    #[ORM\Column(name: 'AssetType', length: 50)]
    private string $assetType;

    #[ORM\Column(name: 'MimeType', length: 255)]
    private string $mimeType;

    #[ORM\Column(name: 'SizeBytes', type: 'bigint')]
    private string|int $sizeBytes = 0;

    #[ORM\Column(name: 'Sha256', length: 64)]
    private string $sha256 = '';

    #[ORM\Column(name: 'CreatedAt', length: 40)]
    private string $createdAt;

    #[ORM\Column(name: 'UpdatedAt', length: 40)]
    private string $updatedAt;

    /** Set while the asset is in the project's trash. */
    #[ORM\Column(name: 'DeletedAt', length: 40, nullable: true)]
    private ?string $deletedAt = null;

    /** Where a trashed asset lived before; its VirtualPath is then under ".trash/". */
    #[ORM\Column(name: 'OriginalPath', length: 700, nullable: true)]
    private ?string $originalPath = null;

    public function __construct(Project $project, string $virtualPath, string $assetType, string $mimeType, ?string $id = null)
    {
        $this->id = $id ?? Uuid::v4()->toRfc4122();
        $this->project = $project;
        $this->moveTo($virtualPath);
        $this->assetType = $assetType;
        $this->mimeType = $mimeType;
        $this->createdAt = $this->updatedAt = Timestamp::now();
    }

    public function getId(): string
    {
        return $this->id;
    }

    public function getProject(): Project
    {
        return $this->project;
    }

    public function getProjectId(): string
    {
        return $this->project->getId();
    }

    public function getFilename(): string
    {
        return $this->filename;
    }

    public function setFilename(string $filename): void
    {
        $this->filename = $filename;
    }

    public function getVirtualPath(): string
    {
        return $this->virtualPath;
    }

    /** The filename follows the path's last segment. */
    public function moveTo(string $virtualPath): void
    {
        $this->virtualPath = $virtualPath;
        $this->filename = basename($virtualPath);
    }

    public function getAssetType(): string
    {
        return $this->assetType;
    }

    public function setAssetType(string $assetType): void
    {
        $this->assetType = $assetType;
    }

    public function getMimeType(): string
    {
        return $this->mimeType;
    }

    public function setMimeType(string $mimeType): void
    {
        $this->mimeType = $mimeType;
    }

    public function getSizeBytes(): int
    {
        return (int) $this->sizeBytes;
    }

    public function getSha256(): string
    {
        return $this->sha256;
    }

    public function setContentInfo(int $sizeBytes, string $sha256): void
    {
        $this->sizeBytes = $sizeBytes;
        $this->sha256 = $sha256;
    }

    public function getCreatedAt(): string
    {
        return $this->createdAt;
    }

    public function getUpdatedAt(): string
    {
        return $this->updatedAt;
    }

    /** Its project counts as modified too (the hub's "Modified"). */
    public function touch(): void
    {
        $this->updatedAt = Timestamp::now();
        $this->project->touch();
    }

    public function getDeletedAt(): ?string
    {
        return $this->deletedAt;
    }

    public function getOriginalPath(): ?string
    {
        return $this->originalPath;
    }

    public function isTrashed(): bool
    {
        return $this->deletedAt !== null;
    }

    /** Marks the asset as trashed; the caller has already moved it to $trashPath. */
    public function trash(string $trashPath): void
    {
        $this->originalPath = $this->virtualPath;
        $this->deletedAt = Timestamp::now();
        $this->virtualPath = $trashPath;
    }

    /** Takes the asset out of the trash at $path (its filename follows). */
    public function restoreTo(string $path): void
    {
        $this->deletedAt = null;
        $this->originalPath = null;
        $this->moveTo($path);
    }
}
