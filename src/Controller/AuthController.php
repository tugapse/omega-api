<?php

namespace App\Controller;

use App\Exception\AuthenticationException;
use App\Exception\UserExistsException;
use App\Interfaces\IAuthService;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Annotation\Route;
use Throwable;

class AuthController extends AbstractController
{
    public function __construct(
        private readonly IAuthService $authService,
        private readonly LoggerInterface $logger
    ) {
    }

    #[Route('/api/auth/register', name: 'auth_register', methods: ['POST'])]
    public function register(Request $request): JsonResponse
    {
        try {
            $data = json_decode($request->getContent(), true);

            if (empty($data['username']) || empty($data['email']) || empty($data['password'])) {
                return $this->json(['error' => 'Missing required fields: username, email, password.'], JsonResponse::HTTP_BAD_REQUEST);
            }

            $user = $this->authService->register($data);

            return $this->json([
                'id' => $user->getId(),
                'username' => $user->getUsername(),
                'email' => $user->getEmail(),
            ], JsonResponse::HTTP_CREATED);

        } catch (UserExistsException $e) {
            return $this->json(['error' => $e->getMessage()], JsonResponse::HTTP_BAD_REQUEST);
        } catch (Throwable $e) {
            $this->logger->error('Registration failed: ' . $e->getMessage());
            return $this->json(['error' => 'An unexpected error occurred during registration.'], JsonResponse::HTTP_INTERNAL_SERVER_ERROR);
        }
    }

    #[Route('/api/auth/login', name: 'auth_login', methods: ['POST'])]
    public function login(Request $request): JsonResponse
    {
        try {
            $credentials = json_decode($request->getContent(), true);

            if (empty($credentials['username']) || empty($credentials['password'])) {
                return $this->json(['error' => 'Missing credentials: username, password.'], JsonResponse::HTTP_BAD_REQUEST);
            }

            $token = $this->authService->login($credentials);

            $this->logger->info('User logged in successfully: ' . $credentials['username']);
            return $this->json(['token' => $token]);

        } catch (AuthenticationException $e) {
            $this->logger->warning('Login attempt failed for user: ' . ($credentials['username'] ?? 'unknown') . '. Reason: ' . $e->getMessage());
            return $this->json(['error' => $e->getMessage()], JsonResponse::HTTP_UNAUTHORIZED);
        } catch (Throwable $e) {
            $this->logger->error('Login failed: ' . $e->getMessage());
            return $this->json(['error' => 'An unexpected error occurred during login.'], JsonResponse::HTTP_INTERNAL_SERVER_ERROR);
        }
    }

    #[Route('/api/auth/logout', name: 'auth_logout', methods: ['POST'])]
    public function logout(): JsonResponse
    {
        // As per the analysis, logout is stateless on the server side.
        // The client is responsible for discarding the token.
        return $this->json(['message' => 'Logout successful.']);
    }
}