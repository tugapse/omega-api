<?php

namespace App\Entity;

use App\Repository\UserRepository;
use App\Util\Timestamp;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Security\Core\User\PasswordAuthenticatedUserInterface;
use Symfony\Component\Security\Core\User\UserInterface;
use Symfony\Component\Uid\Uuid;

/**
 * Table "Users": PascalCase columns, GUID string
 * ids, and Preferences as a JSON text column in which EditorSettings is itself a
 * JSON-encoded string.
 */
#[ORM\Entity(repositoryClass: UserRepository::class)]
#[ORM\Table(name: 'Users')]
#[ORM\UniqueConstraint(name: 'IX_Users_Username', columns: ['Username'])]
#[ORM\UniqueConstraint(name: 'IX_Users_Email', columns: ['Email'])]
class User implements UserInterface, PasswordAuthenticatedUserInterface
{
    #[ORM\Id]
    #[ORM\Column(name: 'Id', length: 36)]
    private string $id;

    #[ORM\Column(name: 'Username', length: 255)]
    private string $username;

    #[ORM\Column(name: 'Email', length: 255)]
    private string $email;

    #[ORM\Column(name: 'PasswordHash', length: 255)]
    private string $passwordHash = '';

    #[ORM\Column(name: 'CreatedAt', length: 40)]
    private string $createdAt;

    #[ORM\Column(name: 'UpdatedAt', length: 40)]
    private string $updatedAt;

    #[ORM\Column(name: 'Preferences', type: 'text')]
    private string $preferences;

    #[ORM\Column(name: 'TokenVersion', type: 'integer', options: ['default' => 1])]
    private int $tokenVersion = 1;

    /** May use the backoffice (/api/admin). Set by app:user:promote. */
    #[ORM\Column(name: 'IsAdmin', type: 'boolean', options: ['default' => false])]
    private bool $admin = false;

    public function __construct(string $username, string $email)
    {
        $this->id = Uuid::v4()->toRfc4122();
        $this->username = $username;
        $this->email = $email;
        $this->createdAt = $this->updatedAt = Timestamp::now();
        $this->setPreferences('dark', true, []);
    }

    public function getId(): string
    {
        return $this->id;
    }

    public function getUsername(): string
    {
        return $this->username;
    }

    public function setUsername(string $username): void
    {
        $this->username = $username;
    }

    public function getEmail(): string
    {
        return $this->email;
    }

    public function setEmail(string $email): void
    {
        $this->email = $email;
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

    /** @return array{theme: string, notificationsEnabled: bool, editorSettings: array<string, string>} */
    public function getPreferences(): array
    {
        $raw = json_decode($this->preferences, true) ?: [];
        $editor = $raw['EditorSettings'] ?? '{}';
        $editor = is_string($editor) ? (json_decode($editor, true) ?: []) : (array) $editor;

        return [
            'theme' => (string) ($raw['Theme'] ?? 'dark'),
            'notificationsEnabled' => (bool) ($raw['NotificationsEnabled'] ?? true),
            'editorSettings' => array_map('strval', $editor),
        ];
    }

    /** @param array<string, string> $editorSettings */
    public function setPreferences(string $theme, bool $notificationsEnabled, array $editorSettings): void
    {
        $this->preferences = json_encode([
            'EditorSettings' => json_encode((object) array_map('strval', $editorSettings)),
            'NotificationsEnabled' => $notificationsEnabled,
            'Theme' => $theme,
        ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    }

    public function getPassword(): string
    {
        return $this->passwordHash;
    }

    public function setPasswordHash(string $hash): void
    {
        $this->passwordHash = $hash;
    }

    public function getTokenVersion(): int
    {
        return $this->tokenVersion;
    }

    public function incrementTokenVersion(): void
    {
        ++$this->tokenVersion;
        $this->touch();
    }

    public function isAdmin(): bool
    {
        return $this->admin;
    }

    public function setAdmin(bool $admin): void
    {
        $this->admin = $admin;
        $this->touch();
    }

    /** The JWT "sub" claim and the security provider both use the id. */
    public function getUserIdentifier(): string
    {
        return $this->id;
    }

    public function getRoles(): array
    {
        return ['ROLE_USER'];
    }

    public function eraseCredentials(): void
    {
    }
}
