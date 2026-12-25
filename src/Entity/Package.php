<?php

namespace App\Entity;

use App\Repository\PackageRepository;
use App\Util\Timestamp;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * Table "Packages": a set of assets in the user's library, to put in any of
 * their projects. The files are in a zip (see PackageStore).
 */
#[ORM\Entity(repositoryClass: PackageRepository::class)]
#[ORM\Table(name: 'Packages')]
#[ORM\UniqueConstraint(name: 'IX_Packages_OwnerId_Name', columns: ['OwnerId', 'Name'])]
class Package
{
    #[ORM\Id]
    #[ORM\Column(name: 'Id', length: 36)]
    private string $id;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(name: 'OwnerId', referencedColumnName: 'Id', nullable: false, onDelete: 'CASCADE')]
    private User $owner;

    #[ORM\Column(name: 'Name', length: 100)]
    private string $name;

    #[ORM\Column(name: 'Description', type: 'text', nullable: true)]
    private ?string $description;

    /** 1, 2, 3…: goes up every time its files change. */
    #[ORM\Column(name: 'Version', type: 'integer')]
    private int $version = 0;

    /** The project its files last came from (it may be gone). */
    #[ORM\Column(name: 'SourceProjectId', length: 36, nullable: true)]
    private ?string $sourceProjectId = null;

    /** How many files of each asset type, as JSON. */
    #[ORM\Column(name: 'Types', type: 'text')]
    private string $types = '{}';

    /** What its files take in a project. */
    #[ORM\Column(name: 'SizeBytes', type: 'bigint')]
    private string|int $sizeBytes = 0;

    /** What its zip takes in the library. */
    #[ORM\Column(name: 'StoredBytes', type: 'bigint')]
    private string|int $storedBytes = 0;

    #[ORM\Column(name: 'CreatedAt', length: 40)]
    private string $createdAt;

    #[ORM\Column(name: 'UpdatedAt', length: 40)]
    private string $updatedAt;

    public function __construct(User $owner, string $name, ?string $description)
    {
        $this->id = Uuid::v4()->toRfc4122();
        $this->owner = $owner;
        $this->createdAt = Timestamp::now();
        $this->describe($name, $description);
    }

    public function getId(): string
    {
        return $this->id;
    }

    public function getOwnerId(): string
    {
        return $this->owner->getId();
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function getDescription(): ?string
    {
        return $this->description;
    }

    public function describe(string $name, ?string $description): void
    {
        $this->name = $name;
        $this->description = $description === '' ? null : $description;
        $this->updatedAt = Timestamp::now();
    }

    public function getVersion(): int
    {
        return $this->version;
    }

    public function getSourceProjectId(): ?string
    {
        return $this->sourceProjectId;
    }

    /** @return array<string, int> */
    public function getTypes(): array
    {
        return json_decode($this->types, true) ?: [];
    }

    public function getSizeBytes(): int
    {
        return (int) $this->sizeBytes;
    }

    public function getStoredBytes(): int
    {
        return (int) $this->storedBytes;
    }

    /**
     * New files: the next version.
     *
     * @param array<string, int> $types
     */
    public function setContents(string $sourceProjectId, array $types, int $sizeBytes, int $storedBytes): void
    {
        ++$this->version;
        $this->sourceProjectId = $sourceProjectId;
        $this->types = json_encode((object) $types);
        $this->sizeBytes = $sizeBytes;
        $this->storedBytes = $storedBytes;
        $this->updatedAt = Timestamp::now();
    }

    public function getCreatedAt(): string
    {
        return $this->createdAt;
    }

    public function getUpdatedAt(): string
    {
        return $this->updatedAt;
    }
}
