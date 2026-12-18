<?php

namespace App\Entity;

use App\Repository\OAuthCodeRepository;
use App\Util\Timestamp;
use Doctrine\ORM\Mapping as ORM;

/** Short-lived single-use OAuth 2.1 authorization code bound to a PKCE S256 challenge. */
#[ORM\Entity(repositoryClass: OAuthCodeRepository::class)]
#[ORM\Table(name: 'OAuthCodes')]
#[ORM\Index(name: 'IX_OAuthCodes_UserId', columns: ['UserId'])]
class OAuthCode
{
    #[ORM\Id]
    #[ORM\Column(name: 'CodeHash', length: 64)]
    private string $codeHash;

    #[ORM\Column(name: 'ClientId', length: 64)]
    private string $clientId;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(name: 'UserId', referencedColumnName: 'Id', nullable: false, onDelete: 'CASCADE')]
    private User $user;

    #[ORM\Column(name: 'RedirectUri', length: 500)]
    private string $redirectUri;

    #[ORM\Column(name: 'CodeChallenge', length: 128)]
    private string $codeChallenge;

    #[ORM\Column(name: 'Scopes', type: 'text')]
    private string $scopes;

    #[ORM\Column(name: 'ProjectIds', type: 'text', nullable: true)]
    private ?string $projectIds;

    #[ORM\Column(name: 'ExpiresAt', length: 40)]
    private string $expiresAt;

    #[ORM\Column(name: 'UsedAt', length: 40, nullable: true)]
    private ?string $usedAt = null;

    #[ORM\Column(name: 'CreatedAt', length: 40)]
    private string $createdAt;

    /**
     * @param string[]      $scopes
     * @param string[]|null $projectIds
     */
    public function __construct(
        string $codeHash,
        string $clientId,
        User $user,
        string $redirectUri,
        string $codeChallenge,
        array $scopes,
        ?array $projectIds,
        string $expiresAt,
    ) {
        $this->codeHash = $codeHash;
        $this->clientId = $clientId;
        $this->user = $user;
        $this->redirectUri = $redirectUri;
        $this->codeChallenge = $codeChallenge;
        $this->scopes = json_encode(array_values($scopes), JSON_UNESCAPED_SLASHES);
        $this->projectIds = $projectIds !== null ? json_encode(array_values($projectIds), JSON_UNESCAPED_SLASHES) : null;
        $this->expiresAt = $expiresAt;
        $this->createdAt = Timestamp::now();
    }

    public function getCodeHash(): string
    {
        return $this->codeHash;
    }

    public function getClientId(): string
    {
        return $this->clientId;
    }

    public function getUser(): User
    {
        return $this->user;
    }

    public function getRedirectUri(): string
    {
        return $this->redirectUri;
    }

    public function getCodeChallenge(): string
    {
        return $this->codeChallenge;
    }

    /** @return string[] */
    public function getScopes(): array
    {
        $decoded = json_decode($this->scopes, true);

        return is_array($decoded) ? array_values(array_map('strval', $decoded)) : [];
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

    public function isExpired(): bool
    {
        return strcmp(Timestamp::now(), $this->expiresAt) >= 0;
    }

    public function isUsed(): bool
    {
        return $this->usedAt !== null;
    }

    public function markUsed(): void
    {
        $this->usedAt ??= Timestamp::now();
    }
}
