<?php

namespace App\Exception;

class AuthenticationException extends \Exception
{
    public function __construct(string $message = 'Invalid credentials.', int $code = 401, ?\Throwable $previous = null)
    {
        parent::__construct($message, $code, $previous);
    }
}