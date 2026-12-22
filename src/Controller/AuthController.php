<?php

namespace App\Controller;

use App\Entity\User;
use App\Http\Input;
use App\Http\Json;
use App\Http\View;
use App\Security\RateLimitGuard;
use App\Service\AuthService;
use Psr\Log\LoggerInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

#[AsController]
#[Route('/api/auth')]
class AuthController
{
    private const MIN_PASSWORD_LENGTH = 8;
    private const MAX_PASSWORD_LENGTH = 72;
    private const MAX_USERNAME_LENGTH = 255;

    public function __construct(
        private readonly AuthService $auth,
        private readonly RateLimitGuard $rateLimits,
        private readonly LoggerInterface $logger,
    ) {
    }

    #[Route('/register', methods: ['POST'])]
    public function register(Request $request): JsonResponse
    {
        $this->rateLimits->consumeRegister($request);

        $in = Input::json($request);
        $username = $in->string('username', true);
        $email = $in->string('email', true);
        $password = $in->string('password', true);
        $in->length('username', $username, 3, 30);
        $in->pattern('username', $username, '/^[a-zA-Z0-9_]+$/', 'Username may only contain letters, numbers and underscores.');
        if ($email !== null && $email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $in->error('email', 'The Email field is not a valid e-mail address.');
        }
        $in->length('password', $password, self::MIN_PASSWORD_LENGTH, self::MAX_PASSWORD_LENGTH);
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

        $this->rateLimits->consumeLogin($request, $username);

        if (mb_strlen($username) > self::MAX_USERNAME_LENGTH || strlen($password) > self::MAX_PASSWORD_LENGTH) {
            return $this->loginFailed($request, $username);
        }

        $token = $this->auth->login($username, $password);
        if ($token === null) {
            return $this->loginFailed($request, $username);
        }

        return Json::response(['token' => $token, 'accessToken' => $token, 'tokenType' => 'bearer']);
    }

    private function loginFailed(Request $request, string $username): JsonResponse
    {
        $safeUsername = preg_replace('/[\x00-\x1F\x7F]/', '', mb_substr($username, 0, 64)) ?? '';
        $this->logger->warning('[AUTH ERROR] Login failed for user "{username}" from {ip}.', [
            'username' => $safeUsername,
            'ip' => $request->getClientIp() ?: 'unknown',
        ]);

        return Json::response(['detail' => 'Invalid credentials'], 401);
    }

    /** Revokes all active JWT sessions for the authenticated user by bumping tokenVersion. */
    #[Route('/logout', methods: ['POST'])]
    public function logout(#[CurrentUser] ?User $user): JsonResponse
    {
        if ($user !== null) {
            $this->auth->logout($user);
        }

        return Json::response(['message' => 'Successfully logged out']);
    }
}
