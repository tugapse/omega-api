<?php

namespace App\Entity;

use App\Repository\OAuthClientRepository;
use App\Util\Timestamp;
use Doctrine\ORM\Mapping as ORM;

/** Dynamically registered OAuth 2.1 public client (MCP clients). */
#[ORM\Entity(repositoryClass: OAuthClientRepository::class)]
#[ORM\Table(name: 'OAuthClients')]
class OAuthClient
{
    #[ORM\Id]
    #[ORM\Column(name: 'ClientId', length: 64)]
    private string $clientId;

    #[ORM\Column(name: 'ClientName', length: 120)]
    private string $clientName;

    #[ORM\Column(name: 'RedirectUris', type: 'text')]
    private string $redirectUris;

    #[ORM\Column(name: 'CreatedAt', length: 40)]
    private string $createdAt;

    /** @param string[] $redirectUris */
    public function __construct(string $clientId, string $clientName, array $redirectUris)
    {
        $this->clientId = $clientId;
        $this->clientName = $clientName;
        $this->redirectUris = json_encode(array_values($redirectUris), JSON_UNESCAPED_SLASHES);
        $this->createdAt = Timestamp::now();
    }

    public function getClientId(): string
    {
        return $this->clientId;
    }

    public function getClientName(): string
    {
        return $this->clientName;
    }

    /** @return string[] */
    public function getRedirectUris(): array
    {
        $decoded = json_decode($this->redirectUris, true);

        return is_array($decoded) ? array_values(array_map('strval', $decoded)) : [];
    }

    public function hasRedirectUri(string $uri): bool
    {
        return in_array($uri, $this->getRedirectUris(), true);
    }

    public function getCreatedAt(): string
    {
        return $this->createdAt;
    }
}
