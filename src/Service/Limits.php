<?php

namespace App\Service;

use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * What each account may use. A limit is what an admin set in the backoffice, else the server's
 * environment variable, else the default here.
 * A total of bytes may be a float: 2 GiB does not fit an int where PHP is 32-bit (a Raspberry Pi).
 */
class Limits
{
    public const MAX_PROJECTS_PER_USER = 'maxProjectsPerUser';
    public const MAX_USER_STORAGE_BYTES = 'maxUserStorageBytes';
    public const MAX_ASSET_BYTES = 'maxAssetBytes';

    private const DEFAULTS = [
        self::MAX_PROJECTS_PER_USER => 50,
        self::MAX_USER_STORAGE_BYTES => 2 * 1024 * 1024 * 1024, // 2 GiB
        self::MAX_ASSET_BYTES => 50 * 1024 * 1024, // 50 MiB
    ];

    private const SETTING_PREFIX = 'limit.';

    /** @var array<string, int|float> without what the admin set */
    private readonly array $server;

    public function __construct(
        private readonly Settings $settings,
        #[Autowire(env: 'default::OMEGA_MAX_PROJECTS_PER_USER')] ?string $maxProjects = null,
        #[Autowire(env: 'default::OMEGA_MAX_USER_STORAGE_BYTES')] ?string $maxStorage = null,
        #[Autowire(env: 'default::OMEGA_MAX_ASSET_BYTES')] ?string $maxAsset = null,
    ) {
        $this->server = [
            self::MAX_PROJECTS_PER_USER => self::positive($maxProjects) ?? self::DEFAULTS[self::MAX_PROJECTS_PER_USER],
            self::MAX_USER_STORAGE_BYTES => self::positive($maxStorage) ?? self::DEFAULTS[self::MAX_USER_STORAGE_BYTES],
            self::MAX_ASSET_BYTES => self::positive($maxAsset) ?? self::DEFAULTS[self::MAX_ASSET_BYTES],
        ];
    }

    /** @return string[] */
    public static function names(): array
    {
        return array_keys(self::DEFAULTS);
    }

    public function get(string $name): int|float
    {
        return $this->custom($name) ?? $this->server[$name];
    }

    /** Null goes back to the server's value. */
    public function set(string $name, int|float|null $value): void
    {
        $this->settings->set(self::SETTING_PREFIX.$name, $value === null ? null : number_format($value, 0, '', ''));
    }

    /** @return array<string, array{value: int|float, serverValue: int|float, custom: bool}> */
    public function describe(): array
    {
        $limits = [];
        foreach (self::names() as $name) {
            $limits[$name] = [
                'value' => $this->get($name),
                'serverValue' => $this->server[$name],
                'custom' => $this->custom($name) !== null,
            ];
        }

        return $limits;
    }

    private function custom(string $name): int|float|null
    {
        return self::positive($this->settings->get(self::SETTING_PREFIX.$name));
    }

    private static function positive(?string $value): int|float|null
    {
        $value = trim((string) $value);

        return ctype_digit($value) && $value + 0 > 0 ? $value + 0 : null;
    }
}
