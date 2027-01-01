<?php

namespace App\Service;

use App\Entity\Project;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

/** What the fields of a project may hold, for the API and for the MCP tools. */
final class ProjectRules
{
    public const VERSION = '/^\d+\.\d+\.\d+$/';
    public const VERSION_MESSAGE = 'Version must match semantic versioning format (x.y.z).';
    public const ENVIRONMENTS = ['development', 'staging', 'production'];
    public const MAX_NAME = 100;
    public const MAX_DESCRIPTION = 500;

    /** Refuses the first wrong value; null is a field that was not given. */
    public static function check(?string $name, ?string $description, ?string $environment, ?string $version, ?string $status = null): void
    {
        $problem = match (true) {
            $name !== null && (trim($name) === '' || mb_strlen($name) > self::MAX_NAME) => 'Project name must have 1 to '.self::MAX_NAME.' characters.',
            $description !== null && mb_strlen($description) > self::MAX_DESCRIPTION => 'Description must have at most '.self::MAX_DESCRIPTION.' characters.',
            $environment !== null && !in_array($environment, self::ENVIRONMENTS, true) => 'Environment must be one of: '.implode(', ', self::ENVIRONMENTS).'.',
            $version !== null && preg_match(self::VERSION, $version) !== 1 => self::VERSION_MESSAGE,
            $status !== null && !in_array($status, Project::STATUSES, true) => 'Status must be one of: '.implode(', ', Project::STATUSES).'.',
            default => null,
        };
        if ($problem !== null) {
            throw new BadRequestHttpException($problem);
        }
    }
}
