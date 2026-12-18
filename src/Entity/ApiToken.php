<?php

namespace App\Entity;

use App\Repository\ApiTokenRepository;
use App\Util\Timestamp;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/** Personal access token or OAuth access token owned by a user. */
#[ORM\Entity(repositoryClass: ApiTokenRepository::class)]
#[ORM\Table(name: 'ApiTokens')]
#[ORM\UniqueConstraint(name: 'IX_ApiTokens_TokenHash', columns: ['TokenHash'])]
#[ORM\Index(name: 'IX_ApiTokens_UserId', columns: ['UserId'])]
#[ORM\Index(name: 'IX_ApiTokens_Prefix', columns: ['Prefix'])]
class ApiToken
{
    public const SOURCE_MANUAL = 'manual';
    public const SOURCE_OAUTH = 'oauth';

    #[ORM\Id]
    #[ORM\Column(name: 'Id', length: 36)]
    private string $id;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(name: 'UserId', referencedColumnName: 'Id', nullable: false, onDelete: 'CASCADE')]
    private User $user;

    #[ORM\Column(name: 'Name', length: 100)]
    private string $name;

    #[ORM\Column(name: 'Source', length: 20)]
    private string $source;

    #[ORM\Column(name: 'ClientId', length: 64, nullable: true)]
    private ?string $clientId;

    #[ORM\Column(name: 'Prefix', length: 24)]
    private string $prefix;

    #[ORM\Column(name: 'TokenHash', length: 64)]
    private string $tokenHash;

    #[ORM\Column(name: 'Scopes', type: 'text')]
    private string $scopes;

    #[ORM\Column(name: 'ProjectIds', type: 'text', nullable: true)]
    private ?string $projectIds;

    #[ORM\Column(name: 'ExpiresAt', length: 40, nullable: true)]
    private ?string $expiresAt;

    #[ORM\Column(name: 'LastUsedAt', length: 40, nullable: true)]
    private ?string $lastUsedAt = null;

    #[ORM\Column(name: 'RevokedAt', length: 40, nullable: true)]
    private ?string $revokedAt = null;

    #[ORM\Column(name: 'CreatedAt', length: 40)]
    private string $createdAt;

    /**
     * @param string[]      $scopes
     * @param string[]|null $projectIds
     */
    public function __construct(
        User $user,
        string $name,
        string $source,
        string $prefix,
        string $tokenHash,
        array $scopes,
        ?array $projectIds = null,
        ?string $expiresAt = null,
        ?string $clientId = null,
    ) {
        $this->id = Uuid::v4()->toRfc4122();
        $this->user = $user;
        $this->name = $name;
        $this->source = $source;
        $this->prefix = $prefix;
        $this->tokenHash = $tokenHash;
        $this->scopes = json_encode(array_values($scopes), JSON_UNESCAPED_SLASHES);
        $this->projectIds = $projectIds !== null ? json_encode(array_values($projectIds), JSON_UNESCAPED_SLASHES) : null;
        $this->expiresAt = $expiresAt;
        $this->clientId = $clientId;
        $this->createdAt = Timestamp::now();
    }

    public function getId(): string
    {
        return $this->id;
    }

    public function getUser(): User
    {
        return $this->user;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function getSource(): string
    {
        return $this->source;
    }

    public function getClientId(): ?string
    {
        return $this->clientId;
    }

    public function getPrefix(): string
    {
        return $this->prefix;
    }

    public function getTokenHash(): string
    {
        return $this->tokenHash;
    }

    /** @return string[] */
    public function getScopes(): array
    {
        $decoded = json_decode($this->scopes, true);

        return is_array($decoded) ? array_values(array_map('strval', $decoded)) : [];
    }

    public function hasScope(string $scope): bool
    {
        return in_array($scope, $this->getScopes(), true);
    }

    /** @return string[]|null */
    public function getProjectIds(): ?array
    {
        if ($this->projectIds === null) {
            return null;
        }
        $decoded = json_decode($this->projectIds, true);

        return is_array($decoded) ? array_values(array_map('strval', $decoded)) : [];
    }

    public function allowsProject(string $projectId): bool
    {
        $allowed = $this->getProjectIds();

        return $allowed === null || in_array($projectId, $allowed, true);
    }

    public function getExpiresAt(): ?string
    {
        return $this->expiresAt;
    }

    public function isExpired(): bool
    {
        if ($this->expiresAt === null) {
            return false;
        }

        return strcmp(Timestamp::now(), $this->expiresAt) >= 0;
    }

    public function getLastUsedAt(): ?string
    {
        return $this->lastUsedAt;
    }

    public function markUsed(): void
    {
        $this->lastUsedAt = Timestamp::now();
    }

    public function getRevokedAt(): ?string
    {
        return $this->revokedAt;
    }

    public function isRevoked(): bool
    {
        return $this->revokedAt !== null;
    }

    public function revoke(): void
    {
        $this->revokedAt ??= Timestamp::now();
    }

    public function getCreatedAt(): string
    {
        return $this->createdAt;
    }
}
