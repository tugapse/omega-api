<?php

namespace App\Http;

use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

/**
 * Reads and checks a JSON request body. Keys are matched case-insensitively,
 * as ASP.NET's model binding does, so "Name" and "name" both work.
 */
final class Input
{
    /** @var array<string, string[]> */
    private array $errors = [];

    /** @param array<string, mixed> $data lower-cased keys */
    private function __construct(private readonly array $data)
    {
    }

    public static function json(Request $request): self
    {
        return self::decode($request->getContent());
    }

    /** JSON that came in a field of a form. */
    public static function decode(string $content): self
    {
        $content = trim($content);
        if ($content === '') {
            return new self([]);
        }
        try {
            $data = json_decode($content, true, 64, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new BadRequestHttpException('The request body is not valid JSON.');
        }
        if (!is_array($data) || array_is_list($data) && $data !== []) {
            throw new BadRequestHttpException('The request body must be a JSON object.');
        }

        return new self(array_change_key_case($data, CASE_LOWER));
    }

    public function has(string $key): bool
    {
        return array_key_exists(strtolower($key), $this->data) && $this->data[strtolower($key)] !== null;
    }

    public function raw(string $key): mixed
    {
        return $this->data[strtolower($key)] ?? null;
    }

    public function string(string $key, bool $required = false): ?string
    {
        $value = $this->raw($key);
        if ($value === null) {
            if ($required) {
                $this->error($key, "The $key field is required.");
            }

            return null;
        }
        if (!is_string($value)) {
            $this->error($key, "The $key field must be a string.");

            return null;
        }
        if ($required && $value === '') {
            $this->error($key, "The $key field is required.");
        }

        return $value;
    }

    public function bool(string $key, bool $default): bool
    {
        $value = $this->raw($key);
        if ($value === null) {
            return $default;
        }
        if (!is_bool($value)) {
            $this->error($key, "The $key field must be a boolean.");

            return $default;
        }

        return $value;
    }

    public function int(string $key): ?int
    {
        $value = $this->raw($key);
        if ($value !== null && !is_int($value)) {
            $this->error($key, "The $key field must be a whole number.");

            return null;
        }

        return $value;
    }

    public function oneOf(string $key, ?string $value, array $allowed): void
    {
        if ($value !== null && !in_array($value, $allowed, true)) {
            $this->error($key, "The $key field must be one of: ".implode(', ', $allowed).'.');
        }
    }

    public function object(string $key): ?self
    {
        $value = $this->raw($key);
        if ($value === null) {
            return null;
        }
        if (!is_array($value) || array_is_list($value) && $value !== []) {
            $this->error($key, "The $key field must be an object.");

            return null;
        }

        return new self(array_change_key_case($value, CASE_LOWER));
    }

    /** @return array<string, string> */
    public function stringMap(string $key): array
    {
        $value = $this->raw($key);
        if ($value === null) {
            return [];
        }
        if (!is_array($value)) {
            $this->error($key, "The $key field must be an object.");

            return [];
        }
        $map = [];
        foreach ($value as $k => $v) {
            if (!is_scalar($v)) {
                $this->error($key, "The $key field may only contain string values.");

                return [];
            }
            $map[(string) $k] = is_bool($v) ? ($v ? 'true' : 'false') : (string) $v;
        }

        return $map;
    }

    public function length(string $key, ?string $value, int $min, int $max): void
    {
        if ($value !== null && (mb_strlen($value) < $min || mb_strlen($value) > $max)) {
            $this->error($key, $min > 0
                ? "The field $key must be a string with a minimum length of $min and a maximum length of $max."
                : "The field $key must be a string with a maximum length of $max.");
        }
    }

    public function pattern(string $key, ?string $value, string $regex, string $message): void
    {
        if ($value !== null && !preg_match($regex, $value)) {
            $this->error($key, $message);
        }
    }

    public function error(string $key, string $message): void
    {
        $this->errors[ucfirst($key)][] = $message;
    }

    /** Merges a nested object's errors under "parent.Child" keys. */
    public function absorb(string $prefix, self $nested): void
    {
        foreach ($nested->errors as $key => $messages) {
            foreach ($messages as $message) {
                $this->errors[ucfirst($prefix).'.'.$key][] = $message;
            }
        }
        $nested->errors = [];
    }

    /** @throws ValidationException */
    public function validate(): void
    {
        if ($this->errors !== []) {
            throw new ValidationException($this->errors);
        }
    }
}
