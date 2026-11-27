<?php

namespace App\Controller;

use App\Dto\AssetCode\AssetCodeCreateDto;
use App\Dto\AssetCode\AssetCodeUpdateDto;
use App\Entity\User;
use App\Interfaces\IAssetCodeService;
use Lcobucci\JWT\Encoding\JoseEncoder;
use Lcobucci\JWT\Token\Parser;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\ParameterBag\ParameterBagInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\Routing\Annotation\Route;
use Symfony\Contracts\HttpClient\HttpClientInterface;

#[Route('/api/projects/{projectId}/code')]
class AssetCodeController extends AbstractController
{
    private IAssetCodeService $assetCodeService;
    private HttpClientInterface $httpClient;
    private Security $security;
    private ParameterBagInterface $params;

    public function __construct(
        IAssetCodeService $assetCodeService,
        HttpClientInterface $httpClient,
        Security $security,
        ParameterBagInterface $params
    ) {
        $this->assetCodeService = $assetCodeService;
        $this->httpClient = $httpClient;
        $this->security = $security;
        $this->params = $params;
    }

    private function getAuthenticatedUserUuid(Request $request): string
    {
        /** @var User|null $user */
        $user = $this->security->getUser();
        if ($user) {
            return $user->getId()->toRfc4122();
        }

        if ($request->query->has('token')) {
            $token = $request->query->get('token');
            try {
                $parser = new Parser(new JoseEncoder());
                $jwt = $parser->parse($token);
                $claims = $jwt->claims();
                // 'sub' is the standard claim for subject (user ID)
                if ($claims->has('sub')) {
                    return $claims->get('sub');
                }
            } catch (\Exception $e) {
                // Log the error or handle it as needed, but for security, deny access.
                throw new AccessDeniedHttpException('Invalid token in query parameter.');
            }
        }

        throw new AccessDeniedHttpException('Authentication required.');
    }

    #[Route('/tree', name: 'asset_code_get_tree', methods: ['GET'])]
    public function getFileTree(string $projectId, Request $request): JsonResponse
    {
        $userUuid = $this->getAuthenticatedUserUuid($request);
        $tree = $this->assetCodeService->getWorkspaceTree($userUuid, $projectId);
        return $this->json($tree);
    }

    #[Route('/files', name: 'asset_code_get_file', methods: ['GET'])]
    public function getFileContent(string $projectId, Request $request): JsonResponse
    {
        $userUuid = $this->getAuthenticatedUserUuid($request);
        $path = $request->query->get('path');
        if (!$path) {
            throw new BadRequestHttpException('Missing required query parameter: path');
        }

        $content = $this->assetCodeService->getFileContent($userUuid, $projectId, $path);
        return $this->json(['content' => $content]);
    }

    #[Route('/files', name: 'asset_code_create_file', methods: ['POST'])]
    public function createFile(string $projectId, Request $request, #[MapRequestPayload] AssetCodeCreateDto $dto): JsonResponse
    {
        $userUuid = $this->getAuthenticatedUserUuid($request);
        $this->assetCodeService->createFile($userUuid, $projectId, $dto->path, $dto->template);

        return new JsonResponse(null, Response::HTTP_CREATED);
    }

    #[Route('/files', name: 'asset_code_update_file', methods: ['PUT'])]
    public function updateFile(string $projectId, Request $request, #[MapRequestPayload] AssetCodeUpdateDto $dto): Response
    {
        $userUuid = $this->getAuthenticatedUserUuid($request);
        $this->assetCodeService->updateFileContent($userUuid, $projectId, $dto->path, $dto->content);

        return new Response(null, Response::HTTP_NO_CONTENT);
    }

    #[Route('/files', name: 'asset_code_delete_file', methods: ['DELETE'])]
    public function deleteFile(string $projectId, Request $request): Response
    {
        $userUuid = $this->getAuthenticatedUserUuid($request);
        $path = $request->query->get('path');
        if (!$path) {
            throw new BadRequestHttpException('Missing required query parameter: path');
        }

        $this->assetCodeService->deleteFile($userUuid, $projectId, $path);

        return new Response(null, Response::HTTP_NO_CONTENT);
    }

    #[Route('/engine-typings', name: 'asset_code_get_engine_typings', methods: ['GET'])]
    public function getEngineTypings(): Response
    {
        $compilerUrl = $this->params->get('compiler_service_url');
        $response = $this->httpClient->request('GET', $compilerUrl . '/api/compiler/engine-typings');

        return new Response($response->getContent(), $response->getStatusCode(), [
            'Content-Type' => 'text/plain'
        ]);
    }

    #[Route('/workspace-typings', name: 'asset_code_get_workspace_typings', methods: ['GET'])]
    public function getWorkspaceTypings(string $projectId, Request $request): Response
    {
        $userUuid = $this->getAuthenticatedUserUuid($request);
        $compilerUrl = $this->params->get('compiler_service_url');
        $url = "{$compilerUrl}/api/compiler/{$userUuid}/projects/{$projectId}/typings";

        $response = $this->httpClient->request('GET', $url);

        return new Response($response->getContent(), $response->getStatusCode(), [
            'Content-Type' => 'text/plain'
        ]);
    }

    #[Route('/compile', name: 'asset_code_compile', methods: ['POST'])]
    public function compileWorkspace(string $projectId, Request $request): JsonResponse
    {
        $userUuid = $this->getAuthenticatedUserUuid($request);
        $compilerUrl = $this->params->get('compiler_service_url');

        $response = $this->httpClient->request('POST', $compilerUrl . '/api/compile', [
            'json' => [
                'projectUuid' => $projectId,
                'userUuid' => $userUuid,
            ],
        ]);

        return new JsonResponse($response->getContent(), $response->getStatusCode(), [], true);
    }

    #[Route('/bundle', name: 'asset_code_get_bundle', methods: ['GET'])]
    public function getProjectBundle(string $projectId, Request $request): Response
    {
        $userUuid = $this->getAuthenticatedUserUuid($request);
        $bundleContent = $this->assetCodeService->getCompiledBundle($userUuid, $projectId);

        return new Response($bundleContent, Response::HTTP_OK, [
            'Content-Type' => 'application/javascript',
        ]);
    }
}