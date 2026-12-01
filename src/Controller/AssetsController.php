<?php

namespace App\Controller;

use App\Entity\Asset;
use App\Entity\Project;
use App\Entity\User;
use App\Http\Input;
use App\Http\Json;
use App\Http\MultipartFiles;
use App\Http\ThumbnailResponse;
use App\Http\View;
use App\Service\AssetService;
use App\Service\ThumbnailService;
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
    /** Asset ids are UUIDs; the requirement keeps /trash and /folders from matching {assetId}. */
    private const ID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';

    public function __construct(
        private readonly ProjectService $projects,
        private readonly AssetService $assets,
        private readonly ThumbnailService $thumbnails,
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
            'assets' => array_map(fn (Asset $a) => View::asset(
                $a,
                !$this->assets->hasFile($a),
                ThumbnailService::supports($a) ? $this->thumbnails->updatedAt($a) : null,
            ), $assets),
            'folders' => $this->assets->folderPaths($project),
        ]);
    }

    /**
     * multipart/form-data: file, virtual_path, asset_type (optional: from the
     * extension), on_conflict = replace (default) | rename | fail (409).
     */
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
            (string) $request->request->get('asset_type', ''),
            $file->getPathname(),
            $file->getClientOriginalName(),
            $file->getClientMimeType() ?: 'application/octet-stream',
            (string) $request->request->get('on_conflict', 'replace'),
        );

        return Json::response(View::asset($asset), 201);
    }

    #[Route('/{assetId}', methods: ['GET'], requirements: ['assetId' => self::ID])]
    public function download(#[CurrentUser] User $user, string $projectId, string $assetId): BinaryFileResponse
    {
        $asset = $this->asset($user, $projectId, $assetId);
        $response = $this->file($asset, $asset->getMimeType());
        $response->setContentDisposition(ResponseHeaderBag::DISPOSITION_ATTACHMENT, $asset->getFilename(), self::asciiFallback($asset->getFilename()));

        return $response;
    }

    #[Route('/{assetId}/text', methods: ['GET'], requirements: ['assetId' => self::ID])]
    public function text(#[CurrentUser] User $user, string $projectId, string $assetId): BinaryFileResponse
    {
        return $this->file($this->asset($user, $projectId, $assetId), 'text/plain; charset=utf-8');
    }

    #[Route('/{assetId}', methods: ['PATCH'], requirements: ['assetId' => self::ID])]
    public function update(#[CurrentUser] User $user, string $projectId, string $assetId, Request $request): JsonResponse
    {
        $in = Input::json($request);
        $virtualPath = $in->string('virtualPath');
        $assetType = $in->string('assetType');
        $onConflict = $in->string('onConflict') ?? 'fail';
        $in->validate();

        $asset = $this->assets->update($this->asset($user, $projectId, $assetId), $virtualPath, $assetType, $onConflict);

        return Json::response(View::asset($asset));
    }

    /** JSON {text}: replaces the content of a text asset (scenes are saved this way). */
    #[Route('/{assetId}/text', methods: ['PUT'], requirements: ['assetId' => self::ID])]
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
    #[Route('/{assetId}/raw', methods: ['PUT'], requirements: ['assetId' => self::ID])]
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

    /** Moves the asset to the trash; ?permanent=1, or an asset already in the trash, deletes it for good. */
    #[Route('/{assetId}', methods: ['DELETE'], requirements: ['assetId' => self::ID])]
    public function delete(#[CurrentUser] User $user, string $projectId, string $assetId, Request $request): JsonResponse
    {
        $asset = $this->asset($user, $projectId, $assetId);
        if ($asset->isTrashed() || $request->query->getBoolean('permanent')) {
            $this->assets->delete($asset);

            return Json::response(['status' => 'success', 'message' => 'Asset record and associated physical file removed cleanly.']);
        }
        $this->assets->trash($asset);

        return Json::response(['status' => 'success', 'message' => 'Asset moved to the trash.']);
    }

    /** The scene's or prefab's picture (taken by the editor when it saves). */
    #[Route('/{assetId}/thumbnail', methods: ['GET'], requirements: ['assetId' => self::ID])]
    public function thumbnail(#[CurrentUser] User $user, string $projectId, string $assetId): BinaryFileResponse
    {
        $path = $this->thumbnails->path($this->asset($user, $projectId, $assetId)) ?? throw new NotFoundHttpException('No thumbnail');

        return ThumbnailResponse::of($path);
    }

    /** Body: the image (JPEG, PNG or WebP, up to 512 KB). Replaces the picture. */
    #[Route('/{assetId}/thumbnail', methods: ['PUT'], requirements: ['assetId' => self::ID])]
    public function saveThumbnail(#[CurrentUser] User $user, string $projectId, string $assetId, Request $request): JsonResponse
    {
        $asset = $this->asset($user, $projectId, $assetId);
        $this->thumbnails->save($asset, (string) $request->getContent());

        return Json::response(['thumbnailAt' => $this->thumbnails->updatedAt($asset)]);
    }

    /** Text assets (scenes, materials…) that refer to this asset as asset://<id>. */
    #[Route('/{assetId}/usages', methods: ['GET'], requirements: ['assetId' => self::ID])]
    public function usages(#[CurrentUser] User $user, string $projectId, string $assetId): JsonResponse
    {
        $users = $this->assets->usages($this->asset($user, $projectId, $assetId));

        return Json::response(['usages' => array_map(fn (Asset $a) => View::asset($a), $users)]);
    }

    #[Route('/{assetId}/restore', methods: ['POST'], requirements: ['assetId' => self::ID])]
    public function restore(#[CurrentUser] User $user, string $projectId, string $assetId): JsonResponse
    {
        return Json::response(View::asset($this->assets->restore($this->asset($user, $projectId, $assetId))));
    }

    #[Route('/trash', methods: ['GET'])]
    public function trash(#[CurrentUser] User $user, string $projectId): JsonResponse
    {
        $project = $this->project($user, $projectId);

        return Json::response(['assets' => array_map(fn (Asset $a) => View::asset($a), $this->assets->listTrash($project))]);
    }

    #[Route('/trash', methods: ['DELETE'])]
    public function emptyTrash(#[CurrentUser] User $user, string $projectId): JsonResponse
    {
        $removed = $this->assets->emptyTrash($this->project($user, $projectId));

        return Json::response(['status' => 'success', 'removed' => $removed]);
    }

    /** JSON {path}: creates an empty folder. */
    #[Route('/folders', methods: ['POST'])]
    public function createFolder(#[CurrentUser] User $user, string $projectId, Request $request): JsonResponse
    {
        $in = Input::json($request);
        $path = $in->string('path', true);
        $in->validate();

        return Json::response(['path' => $this->assets->createFolder($this->project($user, $projectId), (string) $path)], 201);
    }

    /** JSON {from, to}: renames or moves a folder with everything in it. */
    #[Route('/folders', methods: ['PATCH'])]
    public function moveFolder(#[CurrentUser] User $user, string $projectId, Request $request): JsonResponse
    {
        $in = Input::json($request);
        $from = $in->string('from', true);
        $to = $in->string('to', true);
        $in->validate();

        return Json::response($this->assets->moveFolder($this->project($user, $projectId), (string) $from, (string) $to));
    }

    /** ?path=: moves the folder's files to the trash and removes the folder. */
    #[Route('/folders', methods: ['DELETE'])]
    public function deleteFolder(#[CurrentUser] User $user, string $projectId, Request $request): JsonResponse
    {
        $path = (string) $request->query->get('path', '');
        if ($path === '') {
            throw new BadRequestHttpException('The path parameter is required.');
        }
        $trashed = $this->assets->deleteFolder($this->project($user, $projectId), $path);

        return Json::response(['status' => 'success', 'trashed' => $trashed]);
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
