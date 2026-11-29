<?php

namespace App\Http;

use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

/** A 400 with per-field messages, shaped like ASP.NET's validation problem details. */
class ValidationException extends BadRequestHttpException
{
    /** @param array<string, string[]> $errors */
    public function __construct(public readonly array $errors)
    {
        parent::__construct(implode(' ', array_merge(...array_values($errors))));
    }
}
