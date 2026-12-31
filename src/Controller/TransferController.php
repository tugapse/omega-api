<?php

namespace App\Controller;

use App\Entity\User;
use App\Http\Input;
use App\Http\Json;
use App\Http\ProjectZip;
use App\Http\View;
use App\Repository\UserRepository;
use App\Service\ProjectService;
use App\Service\ProjectTransferService;
use App\Service\TransferLinks;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

/** Projects as zips through links that work once (TransferLinks). */
#[AsController]
final class TransferController
{
    private const GONE = 'This link does not exist, was used or is too old. Ask for another one.';

    public function __construct(
        private readonly TransferLinks $links,
        private readonly ProjectService $projects,
        private readonly ProjectTransferService $transfer,
        private readonly UserRepository $users,
    ) {
    }

    #[Route('/api/projects/{projectId}/export-link', methods: ['POST'])]
    public function exportLink(#[CurrentUser] User $user, string $projectId, Request $request): JsonResponse
    {
        $project = $this->projects->find($user, $projectId) ?? throw new NotFoundHttpException('Project not found');

        return Json::response($this->links->forExport($request, $user, $project), 201);
    }

    #[Route('/api/projects/import-link', methods: ['POST'])]
    public function importLink(#[CurrentUser] User $user, Request $request): JsonResponse
    {
        $name = $request->getContent() === '' ? null : Input::json($request)->string('name');

        return Json::response($this->links->forImport($request, $user, ProjectZip::name($name)), 201);
    }

    #[Route('/api/transfers/{ticket}', requirements: ['ticket' => '[0-9a-f]{64}'], methods: ['GET'])]
    public function download(string $ticket, Request $request): BinaryFileResponse
    {
        // A HEAD request only looks: it must not use up the link.
        $grant = $request->isMethod('GET') ? $this->links->redeemExport($ticket) : null;
        $user = $grant === null ? null : $this->users->find($grant['userId']);
        $project = $user === null ? null : $this->projects->find($user, $grant['projectId']);
        if ($project === null) {
            throw new NotFoundHttpException(self::GONE);
        }

        return ProjectZip::download($project, $this->transfer->export($project));
    }

    #[Route('/api/transfers/{ticket}', requirements: ['ticket' => '[0-9a-f]{64}'], methods: ['POST'])]
    public function send(string $ticket, Request $request): JsonResponse
    {
        // Before the link is used up: a wrong path in the command can be put right and sent again.
        $zip = ProjectZip::uploaded($request);
        $grant = $this->links->redeemImport($ticket);
        $user = $grant === null ? null : $this->users->find($grant['userId']);
        if ($user === null) {
            throw new NotFoundHttpException(self::GONE);
        }
        $project = $this->transfer->import($user, $zip, $grant['name']);

        return Json::response(View::project($project, $this->projects->describe([$project])[$project->getId()]), 201);
    }
}
