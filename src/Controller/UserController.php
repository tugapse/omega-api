<?php

namespace App\Controller;

use App\Dto\User\UserUpdateDto;
use App\Dto\User\UserPreferencesDto;
use App\Entity\User;
use App\Entity\UserPreferences;
use Doctrine\ORM\EntityManagerInterface;
use Sensio\Bundle\FrameworkExtraBundle\Configuration\IsGranted;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Annotation\Route;
use Symfony\Component\Serializer\SerializerInterface;
use Symfony\Component\Validator\Validator\ValidatorInterface;

#[Route('/api/users/me')]
#[IsGranted('IS_AUTHENTICATED_FULLY')]
class UserController extends AbstractController
{
    private EntityManagerInterface $entityManager;
    private SerializerInterface $serializer;
    private ValidatorInterface $validator;

    public function __construct(
        EntityManagerInterface $entityManager,
        SerializerInterface $serializer,
        ValidatorInterface $validator
    ) {
        $this->entityManager = $entityManager;
        $this->serializer = $serializer;
        $this->validator = $validator;
    }

    #[Route('', name: 'user_get_profile', methods: ['GET'])]
    public function getProfile(): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        return $this->json([
            'id' => $user->getId(),
            'username' => $user->getUsername(),
            'email' => $user->getEmail(),
        ]);
    }

    #[Route('', name: 'user_update_profile', methods: ['PATCH'])]
    public function updateProfile(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        /** @var UserUpdateDto $dto */
        $dto = $this->serializer->deserialize($request->getContent(), UserUpdateDto::class, 'json');

        $errors = $this->validator->validate($dto);
        if (count($errors) > 0) {
            return $this->json(['errors' => (string) $errors], Response::HTTP_BAD_REQUEST);
        }

        if ($dto->username !== null) {
            $user->setUsername($dto->username);
        }
        if ($dto->email !== null) {
            $user->setEmail($dto->email);
        }

        $this->entityManager->flush();

        return $this->json([
            'id' => $user->getId(),
            'username' => $user->getUsername(),
            'email' => $user->getEmail(),
        ]);
    }

    #[Route('/preferences', name: 'user_get_preferences', methods: ['GET'])]
    public function getPreferences(): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();
        $preferences = $user->getPreferences();

        if (!$preferences) {
            // Return default preferences if none are set
            return $this->json(new UserPreferences());
        }

        return $this->json($preferences);
    }

    #[Route('/preferences', name: 'user_update_preferences', methods: ['PUT'])]
    public function updatePreferences(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        /** @var UserPreferencesDto $dto */
        $dto = $this->serializer->deserialize($request->getContent(), UserPreferencesDto::class, 'json');

        $errors = $this->validator->validate($dto);
        if (count($errors) > 0) {
            return $this->json(['errors' => (string) $errors], Response::HTTP_BAD_REQUEST);
        }

        $preferences = $user->getPreferences();
        if (!$preferences) {
            $preferences = new UserPreferences();
            $user->setPreferences($preferences);
        }

        $preferences->setTheme($dto->theme);
        $preferences->setNotificationsEnabled($dto->notificationsEnabled);
        $preferences->setEditorSettings($dto->editorSettings);

        $this->entityManager->flush();

        return $this->json($preferences);
    }
}