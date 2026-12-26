<?php

namespace App\Controller\Admin;

use App\Entity\User;
use App\Http\Input;
use App\Http\Json;
use App\Security\RateLimitGuard;
use App\Service\AuthService;
use Psr\Log\LoggerInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

/** Signing in to the backoffice: the same account as in the editor, with a token of its own (see AdminSessionVoter). */
#[AsController]
class SessionController
{
    public function __construct(
        private readonly AuthService $auth,
        private readonly RateLimitGuard $rateLimits,
        private readonly LoggerInterface $logger,
    ) {
    }

    #[Route('/api/admin/login', methods: ['POST'])]
    public function login(Request $request): JsonResponse
    {
        $in = Input::json($request);
        $username = $in->string('username', true);
        $password = $in->string('password', true);
        $in->validate();
        $this->rateLimits->consumeLogin($request, $username);

        $user = $this->auth->authenticate($username, $password);
        if ($user === null) {
            $this->logger->warning('[AUTH ERROR] Backoffice login failed from {ip}.', ['ip' => $request->getClientIp() ?: 'unknown']);

            return Json::response(['detail' => 'Invalid credentials'], 401);
        }
        if (!$user->isAdmin()) {
            return Json::response(['detail' => 'This account is not an admin.'], 403);
        }

        return Json::response(['token' => $this->auth->createAdminToken($user)]);
    }

    #[Route('/api/admin/me', methods: ['GET'])]
    public function me(#[CurrentUser] User $user): JsonResponse
    {
        return Json::response(['username' => $user->getUsername(), 'email' => $user->getEmail()]);
    }
}
