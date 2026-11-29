<?php

namespace App\Controller;

use App\Entity\Asset;
use App\Entity\Project;
use App\Entity\User;
use App\Http\Input;
use App\Http\Json;
use App\Http\MultipartFiles;
use App\Http\View;
use App\Service\AssetService;
use App\Service\ProjectService;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\ResponseHeaderBag;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

#[AsController]
#[Route('/api/projects/{projectId}/assets')]
class AssetsController
{
    public function __construct(
        private readonly ProjectService $projects,
        private readonly AssetService $assets,
    ) {
    }

    #[Route('', methods: ['GET'])]
    public function index(#[CurrentUser] User $user, string $projectId): JsonResponse
    {
        $project = $this->project($user, $projectId);
        $assets = $this->assets->listFor($project);

        return Json::response([
            'projectId' => $project->getId(),
            'totalAssets' => count($assets),
            'totalSizeBytes' => array_sum(array_map(fn (Asset $a) => $a->getSizeBytes(), $assets)),
            'assets' => array_map(View::asset(...), $assets),
        ]);
    }

    /** multipart/form-data: file, virtual_path, asset_type */
    #[Route('', methods: ['POST'])]
    public function upload(#[CurrentUser] User $user, string $projectId, Request $request): JsonResponse
    {
        $file = $request->files->get('file');
        if (!$file instanceof UploadedFile || !$file->isValid() || $file->getSize() === 0) {
            throw new BadRequestHttpException($file instanceof UploadedFile && !$file->isValid()
                ? 'Upload failed: '.$file->getErrorMessage()
                : 'No file was uploaded.');
        }
        $project = $this->project($user, $projectId);

        $asset = $this->assets->upload(
            $project,
            (string) $request->request->get('virtual_path', ''),
            (string) $request->request->get('asset_type', 'raw'),
            $file->getPathname(),
            $file->getClientOriginalName(),
            $file->getClientMimeType() ?: 'application/octet-stream',
        );

        return Json::response(View::asset($asset), 201);
    }

    #[Route('/{assetId}', methods: ['GET'])]
    public function download(#[CurrentUser] User $user, string $projectId, string $assetId): BinaryFileResponse
    {
        $asset = $this->asset($user, $projectId, $assetId);
        $response = $this->file($asset, $asset->getMimeType());
        $response->setContentDisposition(ResponseHeaderBag::DISPOSITION_ATTACHMENT, $asset->getFilename(), self::asciiFallback($asset->getFilename()));

        return $response;
    }

    #[Route('/{assetId}/text', methods: ['GET'])]
    public function text(#[CurrentUser] User $user, string $projectId, string $assetId): BinaryFileResponse
    {
        return $this->file($this->asset($user, $projectId, $assetId), 'text/plain; charset=utf-8');
    }

    #[Route('/{assetId}', methods: ['PATCH'])]
    public function update(#[CurrentUser] User $user, string $projectId, string $assetId, Request $request): JsonResponse
    {
        $in = Input::json($request);
        $virtualPath = $in->string('virtualPath');
        $assetType = $in->string('assetType');
        $in->validate();

        $asset = $this->assets->update($this->asset($user, $projectId, $assetId), $virtualPath, $assetType);

        return Json::response(View::asset($asset));
    }

    /** JSON {text}: replaces the content of a text asset (scenes are saved this way). */
    #[Route('/{assetId}/text', methods: ['PUT'])]
    public function writeText(#[CurrentUser] User $user, string $projectId, string $assetId, Request $request): JsonResponse
    {
        $in = Input::json($request);
        $text = $in->raw('text');
        if (!is_string($text)) {
            $in->error('text', 'The Text field is required.');
        }
        $in->validate();

        $asset = $this->assets->writeText($this->asset($user, $projectId, $assetId), $text);

        return Json::response(View::asset($asset));
    }

    /** multipart/form-data: file. Replaces the bytes of a binary asset. */
    #[Route('/{assetId}/raw', methods: ['PUT'])]
    public function writeRaw(#[CurrentUser] User $user, string $projectId, string $assetId, Request $request): JsonResponse
    {
        $asset = $this->asset($user, $projectId, $assetId);
        $file = MultipartFiles::file($request, 'file');
        if ($file === null || !$file->isValid()) {
            throw new BadRequestHttpException('No file was uploaded.');
        }

        $asset = $this->assets->replaceContent($asset, $file->getPathname(), $file->getClientMimeType());

        return Json::response(View::asset($asset));
    }

    #[Route('/{assetId}', methods: ['DELETE'])]
    public function delete(#[CurrentUser] User $user, string $projectId, string $assetId): JsonResponse
    {
        $this->assets->delete($this->asset($user, $projectId, $assetId));

        return Json::response(['status' => 'success', 'message' => 'Asset record and associated physical file removed cleanly.']);
    }

    private function project(User $user, string $projectId): Project
    {
        return $this->projects->find($user, $projectId) ?? throw new NotFoundHttpException('Project not found');
    }

    private function asset(User $user, string $projectId, string $assetId): Asset
    {
        return $this->assets->findOwned($projectId, $assetId, $user->getId()) ?? throw new NotFoundHttpException('Asset not found');
    }

    private function file(Asset $asset, string $contentType): BinaryFileResponse
    {
        $path = $this->assets->filePath($asset);
        if (!is_file($path)) {
            throw new NotFoundHttpException('Asset not found');
        }
        $response = new BinaryFileResponse($path, 200, ['Content-Type' => $contentType], false, null, false, false);
        // The editor caches nothing itself; let the browser revalidate.
        $response->setPrivate();
        $response->headers->addCacheControlDirective('no-cache');

        return $response;
    }

    private static function asciiFallback(string $name): string
    {
        $ascii = preg_replace('/[^\x20-\x7e]|[%\/\\\\"]/', '_', $name);

        return $ascii === '' ? 'download' : $ascii;
    }
}
