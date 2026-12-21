<?php

namespace App\Controller;

use App\Entity\User;
use App\Http\Input;
use App\Http\Json;
use App\Http\View;
use App\Repository\UserRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

#[AsController]
#[Route('/api/users/me')]
class UserController
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly UserRepository $users,
    ) {
    }

    #[Route('', methods: ['GET'])]
    public function me(#[CurrentUser] User $user): JsonResponse
    {
        return Json::response(View::user($user));
    }

    #[Route('', methods: ['PATCH'])]
    public function update(#[CurrentUser] User $user, Request $request): JsonResponse
    {
        $in = Input::json($request);
        $username = $in->string('username');
        $email = $in->string('email');
        if ($username !== null && $username !== '') {
            $in->length('username', $username, 3, 30);
            $in->pattern('username', $username, '/^[a-zA-Z0-9_]+$/', 'Username may only contain letters, numbers and underscores.');
        }
        if ($email !== null && $email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $in->error('email', 'The Email field is not a valid e-mail address.');
        }
        $in->validate();

        $newUsername = $username !== null && $username !== '' ? $username : $user->getUsername();
        $newEmail = $email !== null && $email !== '' ? $email : $user->getEmail();
        if ($this->users->existsWithUsernameOrEmail($newUsername, $newEmail, $user->getId())) {
            throw new BadRequestHttpException('User with this email or username already exists');
        }

        $user->setUsername($newUsername);
        $user->setEmail($newEmail);
        $user->touch();
        $this->em->flush();

        return Json::response(View::user($user));
    }

    #[Route('/preferences', methods: ['GET'])]
    public function preferences(#[CurrentUser] User $user): JsonResponse
    {
        return Json::response(View::preferences($user->getPreferences()));
    }

    #[Route('/preferences', methods: ['PUT'])]
    public function updatePreferences(#[CurrentUser] User $user, Request $request): JsonResponse
    {
        $in = Input::json($request);
        $theme = $in->string('theme') ?? 'dark';
        $in->length('theme', $theme, 1, 32);
        $in->pattern('theme', $theme, '/^[a-zA-Z0-9_-]+$/', 'Theme may only contain letters, numbers, hyphens and underscores.');
        $notifications = $in->bool('notificationsEnabled', true);
        $editor = $in->stringMap('editorSettings');
        if (count($editor) > 200 || strlen((string) json_encode($editor)) > 65536) {
            $in->error('editorSettings', 'editorSettings exceeds the maximum allowed size.');
        }
        $in->validate();

        $user->setPreferences($theme, $notifications, $editor);
        $user->touch();
        $this->em->flush();

        return Json::response(View::preferences($user->getPreferences()));
    }
}
