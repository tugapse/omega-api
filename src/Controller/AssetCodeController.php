<?php

namespace App\Controller;

use App\Entity\User;
use App\Http\Input;
use App\Http\Json;
use App\Service\CodeServiceClient;
use App\Service\ProjectService;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

/**
 * The project's scripts, proxied to omega-code-service for the caller's own
 * projects (anything else is a 404). Port of omega-api-cs AssetCodeController.
 */
#[AsController]
#[Route('/api/projects/{projectId}/code')]
class AssetCodeController
{
    public function __construct(
        private readonly CodeServiceClient $code,
        private readonly ProjectService $projects,
    ) {
    }

    #[Route('/tree', methods: ['GET'])]
    public function tree(#[CurrentUser] User $user, string $projectId): Response
    {
        $response = $this->code->request('GET', $this->path($user, $projectId, 'tree'));

        return $this->passJson($response, null);
    }

    #[Route('/files', methods: ['GET'])]
    public function readFile(#[CurrentUser] User $user, string $projectId, Request $request): Response
    {
        $response = $this->code->request('GET', $this->path($user, $projectId, 'files'), [
            'query' => ['path' => (string) $request->query->get('path', '')],
        ]);
        if ($response === null || $response->getStatusCode() >= 300) {
            return new Response('', 404);
        }

        return $this->passJson($response, null);
    }

    #[Route('/files', methods: ['POST'])]
    public function createFile(#[CurrentUser] User $user, string $projectId, Request $request): Response
    {
        $in = Input::json($request);
        $path = $in->string('path', true);
        $template = $in->string('template');
        $in->validate();

        $response = $this->code->request('POST', $this->path($user, $projectId, 'files'), [
            'json' => ['path' => $path, 'template' => $template ?? 'behavior'],
        ]);
        if (!self::ok($response)) {
            return new Response('File could not be created (it may already exist or path is invalid).', 400);
        }

        return new Response('', 201);
    }

    #[Route('/files', methods: ['PUT'])]
    public function writeFile(#[CurrentUser] User $user, string $projectId, Request $request): Response
    {
        $in = Input::json($request);
        $path = $in->string('path') ?? '';
        $content = $in->string('content') ?? '';
        $in->validate();

        $response = $this->code->request('PUT', $this->path($user, $projectId, 'files'), [
            'json' => ['path' => $path, 'content' => $content],
        ]);
        if (!self::ok($response)) {
            return new Response('Failed to write file content securely.', 400);
        }

        return new Response('', 204);
    }

    #[Route('/files', methods: ['DELETE'])]
    public function deleteFile(#[CurrentUser] User $user, string $projectId, Request $request): Response
    {
        $response = $this->code->request('DELETE', $this->path($user, $projectId, 'files'), [
            'query' => ['path' => (string) $request->query->get('path', '')],
        ]);
        if (!self::ok($response)) {
            return new Response('Failed to delete the specified file or path does not exist.', 400);
        }

        return new Response('', 204);
    }

    #[Route('/engine-typings', methods: ['GET'])]
    public function engineTypings(#[CurrentUser] User $user, string $projectId): Response
    {
        $this->assertOwned($user, $projectId);

        return $this->passText($this->code->request('GET', '/compiler/engine-typings'), 'Failed to pull typing matrix from compiler layer.');
    }

    #[Route('/workspace-typings', methods: ['GET'])]
    public function workspaceTypings(#[CurrentUser] User $user, string $projectId): Response
    {
        $response = $this->code->request('GET', $this->path($user, $projectId, 'typings'));

        return $this->passText($response, 'Failed to resolve workspace definitions profile.');
    }

    /** A failed build (400 from the service) is still a 200 here: the body carries the errors. */
    #[Route('/compile', methods: ['POST'])]
    public function compile(#[CurrentUser] User $user, string $projectId): Response
    {
        $this->assertOwned($user, $projectId);
        $response = $this->code->request('POST', '/compile', [
            'json' => ['projectUuid' => $projectId, 'userUuid' => $user->getId()],
            'timeout' => 120,
        ]);
        if ($response === null) {
            return Json::response(['success' => false, 'message' => 'Gateway routing connection fault: code service unreachable.'], 500);
        }
        $status = $response->getStatusCode();
        if ($status >= 300 && $status !== 400) {
            return new Response('Headless compilation service communication exception.', $status);
        }

        return $this->passJson($response, 200);
    }

    #[Route('/bundle', methods: ['GET'])]
    public function bundle(#[CurrentUser] User $user, string $projectId): Response
    {
        $response = $this->code->request('GET', $this->path($user, $projectId, 'bundle'));
        if (!self::ok($response)) {
            return new Response('Compiled bundle asset is unavailable or has not been built yet.', 404);
        }

        return new Response($response->getContent(false), 200, ['Content-Type' => 'application/javascript']);
    }

    /** The code-service path for one of the caller's projects (404 if it isn't theirs). */
    private function path(User $user, string $projectId, string $suffix): string
    {
        $this->assertOwned($user, $projectId);

        return $this->code->projectPath($user->getId(), $projectId, $suffix);
    }

    private function assertOwned(User $user, string $projectId): void
    {
        if ($this->projects->find($user, $projectId) === null) {
            throw new NotFoundHttpException('Project not found');
        }
    }

    private static function ok(?\Symfony\Contracts\HttpClient\ResponseInterface $response): bool
    {
        return $response !== null && $response->getStatusCode() < 300;
    }

    /** Relays a JSON body; a failed call gives JSON null with 200, as omega-api-cs does for the tree. */
    private function passJson(?\Symfony\Contracts\HttpClient\ResponseInterface $response, ?int $status): Response
    {
        if ($response === null || ($status === null && $response->getStatusCode() >= 300)) {
            return new Response('null', 200, ['Content-Type' => 'application/json']);
        }

        return new Response($response->getContent(false), $status ?? 200, ['Content-Type' => 'application/json; charset=utf-8']);
    }

    private function passText(?\Symfony\Contracts\HttpClient\ResponseInterface $response, string $error): Response
    {
        if ($response === null) {
            return new Response('Internal gateway communication fault: code service unreachable.', 500);
        }
        if ($response->getStatusCode() >= 300) {
            return new Response($error, $response->getStatusCode());
        }

        return new Response($response->getContent(false), 200, ['Content-Type' => 'text/plain; charset=utf-8']);
    }
}
