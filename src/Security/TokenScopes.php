<?php

namespace App\Security;

/** Known scopes for API tokens (PATs and OAuth tokens). */
final class TokenScopes
{
    public const PROJECTS_READ = 'projects:read';
    public const PROJECTS_WRITE = 'projects:write';
    public const PROJECTS_DELETE = 'projects:delete';
    public const ASSETS_READ = 'assets:read';
    public const ASSETS_WRITE = 'assets:write';
    public const SCENES_WRITE = 'scenes:write';
    public const SCRIPTS_WRITE = 'scripts:write';

    /** @var string[] */
    public const ALL = [
        self::PROJECTS_READ,
        self::PROJECTS_WRITE,
        self::PROJECTS_DELETE,
        self::ASSETS_READ,
        self::ASSETS_WRITE,
        self::SCENES_WRITE,
        self::SCRIPTS_WRITE,
    ];

    /** Default scopes granted when none are specified (excludes permanent project deletion). */
    /** @var string[] */
    public const DEFAULT = [
        self::PROJECTS_READ,
        self::PROJECTS_WRITE,
        self::ASSETS_READ,
        self::ASSETS_WRITE,
        self::SCENES_WRITE,
        self::SCRIPTS_WRITE,
    ];

    /**
     * Parses a space-delimited scope string or array and returns only valid unique scopes.
     *
     * @param string|string[]|null $input
     * @return string[]
     */
    public static function normalize(string|array|null $input): array
    {
        if ($input === null) {
            return self::DEFAULT;
        }
        $raw = is_string($input) ? preg_split('/\s+/', trim($input)) ?: [] : $input;
        $valid = [];
        foreach ($raw as $item) {
            if (is_string($item) && in_array($item, self::ALL, true) && !in_array($item, $valid, true)) {
                $valid[] = $item;
            }
        }

        return $valid;
    }

    /**
     * Returns any unknown scope names from the input.
     *
     * @param string|string[] $input
     * @return string[]
     */
    public static function invalid(string|array $input): array
    {
        $raw = is_string($input) ? preg_split('/\s+/', trim($input)) ?: [] : $input;
        $bad = [];
        foreach ($raw as $item) {
            if (!is_string($item) || $item === '') {
                continue;
            }
            if (!in_array($item, self::ALL, true)) {
                $bad[] = $item;
            }
        }

        return $bad;
    }
}
