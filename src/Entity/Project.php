<?php

namespace App\Entity;

use App\Repository\ProjectRepository;
use App\Util\Timestamp;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/** Same table as omega-api-cs: "Projects", Settings as a JSON text column. */
#[ORM\Entity(repositoryClass: ProjectRepository::class)]
#[ORM\Table(name: 'Projects')]
#[ORM\Index(name: 'IX_Projects_Slug', columns: ['Slug'])]
#[ORM\Index(name: 'IX_Projects_OwnerId', columns: ['OwnerId'])]
class Project
{
    #[ORM\Id]
    #[ORM\Column(name: 'Id', length: 36)]
    private string $id;

    #[ORM\Column(name: 'Slug', length: 255)]
    private string $slug;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(name: 'OwnerId', referencedColumnName: 'Id', nullable: false, onDelete: 'CASCADE')]
    private User $owner;

    #[ORM\Column(name: 'Name', length: 255)]
    private string $name;

    #[ORM\Column(name: 'Description', type: 'text', nullable: true)]
    private ?string $description;

    #[ORM\Column(name: 'Status', length: 50)]
    private string $status = 'active';

    #[ORM\Column(name: 'CreatedAt', length: 40)]
    private string $createdAt;

    #[ORM\Column(name: 'UpdatedAt', length: 40)]
    private string $updatedAt;

    #[ORM\Column(name: 'Settings', type: 'text')]
    private string $settings;

    public function __construct(User $owner, string $name, ?string $description, string $environment, string $version)
    {
        $this->id = Uuid::v4()->toRfc4122();
        $this->owner = $owner;
        $this->rename($name);
        $this->description = $description;
        $this->setSettings($environment, $version);
        $this->createdAt = $this->updatedAt = Timestamp::now();
    }

    public function getId(): string
    {
        return $this->id;
    }

    public function getOwnerId(): string
    {
        return $this->owner->getId();
    }

    public function getSlug(): string
    {
        return $this->slug;
    }

    public function getName(): string
    {
        return $this->name;
    }

    /** A new name also gives a new slug, as in omega-api-cs. */
    public function rename(string $name): void
    {
        $this->name = $name;
        $this->slug = \App\Util\Slugger::slug($name);
    }

    public function getDescription(): ?string
    {
        return $this->description;
    }

    public function setDescription(?string $description): void
    {
        $this->description = $description;
    }

    public function getStatus(): string
    {
        return $this->status;
    }

    /** @return array{environment: string, version: string} */
    public function getSettings(): array
    {
        $raw = json_decode($this->settings, true) ?: [];

        return [
            'environment' => (string) ($raw['Environment'] ?? 'development'),
            'version' => (string) ($raw['Version'] ?? '1.0.0'),
        ];
    }

    public function setSettings(string $environment, string $version): void
    {
        $this->settings = json_encode(['Environment' => $environment, 'Version' => $version], JSON_UNESCAPED_SLASHES);
    }

    public function getCreatedAt(): string
    {
        return $this->createdAt;
    }

    public function getUpdatedAt(): string
    {
        return $this->updatedAt;
    }

    public function touch(): void
    {
        $this->updatedAt = Timestamp::now();
    }
}
