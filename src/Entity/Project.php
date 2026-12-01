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

    /** When the owner last opened a scene of it in the editor. */
    #[ORM\Column(name: 'LastOpenedAt', length: 40, nullable: true)]
    private ?string $lastOpenedAt = null;

    /** That scene's asset id. */
    #[ORM\Column(name: 'LastSceneId', length: 36, nullable: true)]
    private ?string $lastSceneId = null;

    public const STATUSES = ['active', 'archived'];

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

    /** 'active' or 'archived' (hidden from the hub by default). */
    public function setStatus(string $status): void
    {
        $this->status = $status;
    }

    /** @return array{environment: string, version: string, startScene: ?string} */
    public function getSettings(): array
    {
        $raw = $this->rawSettings();

        return [
            'environment' => (string) ($raw['Environment'] ?? 'development'),
            'version' => (string) ($raw['Version'] ?? '1.0.0'),
            'startScene' => isset($raw['StartScene']) && is_string($raw['StartScene']) ? $raw['StartScene'] : null,
        ];
    }

    public function setSettings(string $environment, string $version): void
    {
        $raw = isset($this->settings) ? $this->rawSettings() : [];
        $raw['Environment'] = $environment;
        $raw['Version'] = $version;
        $this->settings = json_encode($raw, JSON_UNESCAPED_SLASHES);
    }

    /** The scene the game starts with (an asset id), or null. */
    public function setStartScene(?string $sceneId): void
    {
        $raw = $this->rawSettings();
        if ($sceneId === null) {
            unset($raw['StartScene']);
        } else {
            $raw['StartScene'] = $sceneId;
        }
        $this->settings = json_encode($raw, JSON_UNESCAPED_SLASHES);
    }

    private function rawSettings(): array
    {
        $raw = json_decode($this->settings, true);

        return is_array($raw) ? $raw : [];
    }

    public function getLastOpenedAt(): ?string
    {
        return $this->lastOpenedAt;
    }

    public function getLastSceneId(): ?string
    {
        return $this->lastSceneId;
    }

    /** Opening a scene does not count as modifying the project. */
    public function markOpened(?string $sceneId): void
    {
        $this->lastOpenedAt = Timestamp::now();
        $this->lastSceneId = $sceneId;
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
