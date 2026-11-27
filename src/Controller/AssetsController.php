<?php

namespace App\Controller;

use App\Dto\Asset\AssetTextUpdateDto;
use App\Dto\Asset\AssetUpdateRequestDto;
use App\Service\AssetService;
use App\Services\AuthService;
use Psr\Http\Message\UploadedFileInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Annotation\Route;
use Symfony\Component\Serializer\SerializerInterface;

#[Route('/api/projects/{projectId}/assets', name: 'assets_')]
class AssetsController extends AbstractController
{
    public function __construct(
        private readonly AssetService $assetService,
        private readonly AuthService $authService,
        private readonly SerializerInterface $serializer
    ) {
    }

    #[Route('', name: 'index', methods: ['GET'])]
    public function getProjectAssets(string $projectId): Response
    {
        $user = $this->authService->getAuthenticatedUser();
        $assets = $this->assetService->getProjectAssetIndex($user, $projectId);
        return $this->json($assets);
    }

    #[Route('', name: 'upload', methods: ['POST'])]
    public function uploadAsset(Request $request, string $projectId): Response
    {
        $user = $this->authService->getAuthenticatedUser();
        /** @var UploadedFileInterface $uploadedFile */
        $uploadedFile = $request->files->get('file');
        $virtualPath = $request->request->get('virtual_path');
        $assetType = $request->request->get('asset_type');

        if (!$uploadedFile) {
            return $this->json(['error' => 'No file uploaded.'], Response::HTTP_BAD_REQUEST);
        }

        $asset = $this->assetService->uploadAsset(
            $user,
            $projectId,
            $uploadedFile,
            $virtualPath,
            $assetType
        );

        return $this->json($asset, Response::HTTP_CREATED);
    }

    #[Route('/{assetId}', name: 'download', methods: ['GET'])]
    public function downloadAsset(string $projectId, string $assetId): Response
    {
        $user = $this->authService->getAuthenticatedUser();
        [$stream, $assetResponseDto] = $this->assetService->getAssetStream($user, $projectId, $assetId);

        $response = new StreamedResponse(function () use ($stream) {
            $outputStream = fopen('php://output', 'wb');
            stream_copy_to_stream($stream, $outputStream);
            fclose($outputStream);
            fclose($stream);
        });

        $response->headers->set('Content-Type', $assetResponseDto->MimeType);
        $response->headers->set('Content-Disposition', $response->headers->makeDisposition(
            'attachment',
            $assetResponseDto->Filename
        ));

        return $response;
    }

    #[Route('/{assetId}/text', name: 'get_text', methods: ['GET'])]
    public function getAssetText(string $projectId, string $assetId): Response
    {
        $user = $this->authService->getAuthenticatedUser();
        [$text] = $this->assetService->getAssetTextContent($user, $projectId, $assetId);

        return new Response($text, Response::HTTP_OK, ['Content-Type' => 'text/plain; charset=utf-8']);
    }

    #[Route('/{assetId}', name: 'update_metadata', methods: ['PATCH'])]
    public function updateAssetMetadata(
        string $projectId,
        string $assetId,
        #[MapRequestPayload] AssetUpdateRequestDto $updateDto
    ): Response {
        $user = $this->authService->getAuthenticatedUser();
        $asset = $this->assetService->updateAssetMetadata($user, $projectId, $assetId, $updateDto);

        return $this->json($asset);
    }

    #[Route('/{assetId}/text', name: 'update_text', methods: ['PUT'])]
    public function updateAssetText(
        string $projectId,
        string $assetId,
        #[MapRequestPayload] AssetTextUpdateDto $updateDto
    ): Response {
        $user = $this->authService->getAuthenticatedUser();
        $asset = $this->assetService->updateAssetTextContent($user, $projectId, $assetId, $updateDto);

        return $this->json($asset);
    }

    #[Route('/{assetId}', name: 'delete', methods: ['DELETE'])]
    public function deleteAsset(string $projectId, string $assetId): Response
    {
        $user = $this->authService->getAuthenticatedUser();
        $this->assetService->deleteAsset($user, $projectId, $assetId);

        return $this->json(['message' => 'Asset deleted successfully.'], Response::HTTP_OK);
    }
}