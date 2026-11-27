<?php

namespace App\Controller;

use App\Http\Input;
use App\Http\Json;
use App\Http\View;
use App\Service\AuthService;
use Psr\Log\LoggerInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Routing\Attribute\Route;

#[AsController]
#[Route('/api/auth')]
class AuthController
{
    public function __construct(
        private readonly AuthService $auth,
        private readonly LoggerInterface $logger,
    ) {
    }

    #[Route('/register', methods: ['POST'])]
    public function register(Request $request): JsonResponse
    {
        $in = Input::json($request);
        $username = $in->string('username', true);
        $email = $in->string('email', true);
        $password = $in->string('password', true);
        $in->length('username', $username, 3, 30);
        $in->pattern('username', $username, '/^[a-zA-Z0-9_]+$/', 'Username may only contain letters, numbers and underscores.');
        if ($email !== null && $email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $in->error('email', 'The Email field is not a valid e-mail address.');
        }
        $in->length('password', $password, 6, 72);
        $in->validate();

        $user = $this->auth->register($username, $email, $password);

        return Json::response(View::user($user), 201);
    }

    #[Route('/login', methods: ['POST'])]
    public function login(Request $request): JsonResponse
    {
        $in = Input::json($request);
        $username = $in->string('username', true);
        $password = $in->string('password', true);
        $in->validate();

        $token = $this->auth->login($username, $password);
        if ($token === null) {
            $this->logger->warning('[AUTH ERROR] Login failed for user "{username}".', ['username' => $username]);

            return Json::response(['detail' => 'Invalid credentials'], 401);
        }

        return Json::response(['token' => $token, 'accessToken' => $token, 'tokenType' => 'bearer']);
    }

    /** Tokens are stateless; the client just forgets its token. */
    #[Route('/logout', methods: ['POST'])]
    public function logout(): JsonResponse
    {
        return Json::response(['message' => 'Successfully logged out']);
    }
}
