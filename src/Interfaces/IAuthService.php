<?php

namespace App\Interfaces;

use App\Entity\User;
use App\Exception\AuthenticationException;
use App\Exception\UserExistsException;

interface IAuthService
{
    /**
     * Registers a new user.
     *
     * @param array $data The user registration data (e.g., ['username' => ..., 'email' => ..., 'password' => ...]).
     * @return User The newly created user entity.
     * @throws UserExistsException If a user with the given username or email already exists.
     */
    public function register(array $data): User;

    /**
     * Authenticates a user and returns a JWT.
     *
     * @param array $data The user login data (e.g., ['username' => ..., 'password' => ...]).
     * @return string The generated JSON Web Token.
     * @throws AuthenticationException If the login credentials are invalid.
     */
    public function login(array $data): string;
}