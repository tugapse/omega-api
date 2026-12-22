<?php

namespace App\Controller;

use App\Entity\User;
use App\Http\Input;
use App\Http\Json;
use App\Security\RateLimitGuard;
use App\Security\TokenScopes;
use App\Service\OAuthService;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

#[AsController]
class OAuthController
{
    public function __construct(
        private readonly OAuthService $oauth,
        private readonly RateLimitGuard $rateLimits,
        #[Autowire(env: 'default::OAUTH_PUBLIC_ORIGIN')] private readonly ?string $publicOrigin = null,
    ) {
    }

    /** OAuth 2.1 Authorization Server Metadata (RFC 8414) for MCP clients. */
    #[Route('/.well-known/oauth-authorization-server', methods: ['GET'])]
    public function metadata(Request $request): JsonResponse
    {
        $origin = $this->publicOrigin !== null && trim($this->publicOrigin) !== ''
            ? rtrim(trim($this->publicOrigin), '/')
            : $request->getSchemeAndHttpHost();

        return Json::response([
            'issuer' => $origin,
            'authorization_endpoint' => $origin.'/oauth/authorize',
            'token_endpoint' => $origin.'/api/oauth/token',
            'registration_endpoint' => $origin.'/api/oauth/register',
            'response_types_supported' => ['code'],
            'grant_types_supported' => ['authorization_code'],
            'code_challenge_methods_supported' => ['S256'],
            'token_endpoint_auth_methods_supported' => ['none'],
            'scopes_supported' => TokenScopes::ALL,
        ]);
    }

    /** Dynamic Client Registration (RFC 7591) for public MCP clients. */
    #[Route('/api/oauth/register', methods: ['POST'])]
    public function register(Request $request): JsonResponse
    {
        $this->rateLimits->consumeOAuthRegister($request);

        $in = Input::json($request);
        $name = $in->string('client_name') ?? 'MCP Client';
        $in->length('client_name', $name, 1, 120);

        $rawUris = $in->raw('redirect_uris');
        $uris = [];
        if (!is_array($rawUris) || !array_is_list($rawUris) || $rawUris === []) {
            $in->error('redirect_uris', 'redirect_uris must be a non-empty array of URLs.');
        } else {
            foreach ($rawUris as $uri) {
                if (!is_string($uri) || $uri === '') {
                    $in->error('redirect_uris', 'Each redirect_uri must be a non-empty string.');
                    break;
                }
                $uris[] = $uri;
            }
        }
        $in->validate();

        $client = $this->oauth->registerClient($name, $uris);

        return Json::response([
            'client_id' => $client->getClientId(),
            'client_name' => $client->getClientName(),
            'redirect_uris' => $client->getRedirectUris(),
            'grant_types' => ['authorization_code'],
            'response_types' => ['code'],
            'token_endpoint_auth_method' => 'none',
        ], 201);
    }

    /** Returns client info for the editor's consent screen. */
    #[Route('/api/oauth/clients/{clientId}', methods: ['GET'])]
    public function clientInfo(string $clientId): JsonResponse
    {
        $client = $this->oauth->findClient($clientId) ?? throw new NotFoundHttpException('OAuth client not found');

        return Json::response([
            'clientId' => $client->getClientId(),
            'clientName' => $client->getClientName(),
            'redirectUris' => $client->getRedirectUris(),
            'availableScopes' => TokenScopes::ALL,
        ]);
    }

    /** Called by the logged-in web editor after the user clicks "Allow". */
    #[Route('/api/oauth/authorize', methods: ['POST'])]
    public function authorize(#[CurrentUser] User $user, Request $request): JsonResponse
    {
        $in = Input::json($request);
        $clientId = $in->string('client_id', true) ?? $in->string('clientId');
        $redirectUri = $in->string('redirect_uri', true) ?? $in->string('redirectUri');
        $codeChallenge = $in->string('code_challenge', true) ?? $in->string('codeChallenge');
        $method = $in->string('code_challenge_method') ?? $in->string('codeChallengeMethod') ?? 'S256';
        $state = $in->string('state');

        $rawScopes = $in->raw('scopes') ?? $in->raw('scope');
        if ($rawScopes !== null && !is_array($rawScopes) && !is_string($rawScopes)) {
            $in->error('scopes', 'scopes must be a string or array of strings.');
        } elseif ($rawScopes !== null) {
            $invalid = TokenScopes::invalid($rawScopes);
            if ($invalid !== []) {
                $in->error('scopes', 'Unknown scopes: '.implode(', ', $invalid).'.');
            }
        }
        $scopes = $rawScopes !== null ? TokenScopes::normalize($rawScopes) : TokenScopes::DEFAULT;

        $projectIds = null;
        $rawProjects = $in->raw('projectIds') ?? $in->raw('project_ids');
        if ($rawProjects !== null) {
            if (!is_array($rawProjects) || !array_is_list($rawProjects)) {
                $in->error('projectIds', 'projectIds must be an array of project UUIDs.');
            } else {
                $projectIds = [];
                foreach ($rawProjects as $pid) {
                    if (!is_string($pid) || !preg_match('/^[0-9a-f-]{36}$/i', $pid)) {
                        $in->error('projectIds', 'Each projectId must be a valid UUID.');
                        break;
                    }
                    $projectIds[] = $pid;
                }
            }
        }
        $in->validate();

        $code = $this->oauth->createAuthorizationCode(
            $user,
            $clientId,
            $redirectUri,
            $codeChallenge,
            $method,
            $scopes,
            $projectIds,
        );

        $separator = str_contains($redirectUri, '?') ? '&' : '?';
        $query = http_build_query(array_filter(['code' => $code, 'state' => $state], static fn ($v) => $v !== null && $v !== ''));

        return Json::response([
            'code' => $code,
            'state' => $state,
            'redirectTo' => $redirectUri.$separator.$query,
        ]);
    }

    /** OAuth 2.1 token endpoint (accepts application/x-www-form-urlencoded or JSON). */
    #[Route('/api/oauth/token', methods: ['POST'])]
    public function token(Request $request): JsonResponse
    {
        $this->rateLimits->consumeOAuthToken($request);

        $contentType = strtolower((string) $request->headers->get('Content-Type', ''));
        if (str_contains($contentType, 'application/json')) {
            $data = json_decode($request->getContent(), true);
            $params = is_array($data) ? $data : [];
        } else {
            $params = $request->request->all();
            if ($params === [] && $request->getContent() !== '') {
                parse_str($request->getContent(), $params);
            }
        }

        $grantType = (string) ($params['grant_type'] ?? '');
        if ($grantType !== 'authorization_code') {
            throw new BadRequestHttpException('Unsupported grant_type. Only authorization_code is supported.');
        }

        $code = (string) ($params['code'] ?? '');
        $clientId = (string) ($params['client_id'] ?? '');
        $redirectUri = (string) ($params['redirect_uri'] ?? '');
        $codeVerifier = (string) ($params['code_verifier'] ?? '');

        if ($code === '' || $clientId === '' || $redirectUri === '' || $codeVerifier === '') {
            throw new BadRequestHttpException('Missing required parameters: code, client_id, redirect_uri, code_verifier.');
        }

        return Json::response($this->oauth->exchangeCode($code, $clientId, $redirectUri, $codeVerifier));
    }
}
