<?php

namespace App\Security;

/**
 * Ensures production deployments never run with placeholder or weak secrets.
 */
final class ProductionSecretValidator
{
    private const MIN_SECRET_LENGTH = 32;

    public function validate(string $env, string $appSecret, string $jwtSecret): void
    {
        if ($env !== 'prod') {
            return;
        }
        if ($this->isWeak($appSecret)) {
            throw new \RuntimeException('APP_SECRET must be at least 32 characters and not use a placeholder value in production.');
        }
        if ($this->isWeak($jwtSecret)) {
            throw new \RuntimeException('JWT_SECRET must be at least 32 characters and not use a placeholder value in production.');
        }
    }

    private function isWeak(string $secret): bool
    {
        $trimmed = trim($secret);

        return strlen($trimmed) < self::MIN_SECRET_LENGTH
            || str_starts_with(strtolower($trimmed), 'change-me');
    }
}
