<?php

namespace App\Tests\Api;

use App\Tests\Support\ApiTestCase;

class McpAuthAndRevisionTest extends ApiTestCase
{
    public function testPatLifecycleScopesAndProjectRestriction(): void
    {
        [$jwt] = $this->signUp('pat_owner');
        $p1 = $this->json('POST', '/api/projects', ['name' => 'Alpha'], $jwt);
        $p2 = $this->json('POST', '/api/projects', ['name' => 'Beta'], $jwt);
        self::assertSame(201, $this->httpStatus());

        // Create a read-only PAT restricted to project Alpha.
        $created = $this->json('POST', '/api/users/me/tokens', [
            'name' => 'Read Alpha',
            'scopes' => ['projects:read', 'assets:read'],
            'projectIds' => [$p1['id']],
            'expiresInDays' => 30,
        ], $jwt);
        self::assertSame(201, $this->httpStatus());
        self::assertStringStartsWith('omg_pat_', $created['token']);
        self::assertSame('manual', $created['source']);
        self::assertSame([$p1['id']], $created['projectIds']);
        $pat = $created['token'];

        // List tokens hides plaintext secret.
        $list = $this->json('GET', '/api/users/me/tokens', null, $jwt);
        self::assertSame(200, $this->httpStatus());
        self::assertCount(1, $list['tokens']);
        self::assertArrayNotHasKey('token', $list['tokens'][0]);

        // PAT can list projects (filtered to Alpha) and read Alpha, but Beta returns 404.
        $projects = $this->json('GET', '/api/projects', null, $pat);
        self::assertSame(200, $this->httpStatus());
        self::assertCount(1, $projects);
        self::assertSame($p1['id'], $projects[0]['id']);

        $this->json('GET', '/api/projects/'.$p2['id'], null, $pat);
        self::assertSame(404, $this->httpStatus());

        // PAT lacks projects:write and projects:delete -> 403.
        $this->json('PATCH', '/api/projects/'.$p1['id'], ['name' => 'Renamed'], $pat);
        self::assertSame(403, $this->httpStatus());

        $this->json('DELETE', '/api/projects/'.$p1['id'], null, $pat);
        self::assertSame(403, $this->httpStatus());

        // PAT cannot manage tokens or touch user profile/preferences -> 403.
        $this->json('GET', '/api/users/me/tokens', null, $pat);
        self::assertSame(403, $this->httpStatus());

        $this->json('GET', '/api/users/me', null, $pat);
        self::assertSame(403, $this->httpStatus());

        $this->json('PATCH', '/api/users/me', ['username' => 'hijacked'], $pat);
        self::assertSame(403, $this->httpStatus());

        $this->json('PUT', '/api/users/me/preferences', ['theme' => 'light'], $pat);
        self::assertSame(403, $this->httpStatus());

        // Project-restricted PAT cannot create or duplicate projects -> 403.
        $writeRestricted = $this->json('POST', '/api/users/me/tokens', [
            'name' => 'Write Alpha',
            'scopes' => ['projects:read', 'projects:write', 'assets:write'],
            'projectIds' => [$p1['id']],
        ], $jwt);
        self::assertSame(201, $this->httpStatus());
        $restrictedPat = $writeRestricted['token'];

        $this->json('POST', '/api/projects', ['name' => 'Unauthorized'], $restrictedPat);
        self::assertSame(403, $this->httpStatus());

        $this->json('POST', '/api/projects/'.$p1['id'].'/duplicate', ['name' => 'Dup'], $restrictedPat);
        self::assertSame(403, $this->httpStatus());

        // Revoke token -> subsequent calls return 401.
        $this->json('DELETE', '/api/users/me/tokens/'.$created['id'], null, $jwt);
        self::assertSame(200, $this->httpStatus());

        $this->json('GET', '/api/projects', null, $pat);
        self::assertSame(401, $this->httpStatus());
    }

    public function testPatCreationValidatesScopesAndProjectOwnership(): void
    {
        [$aliceJwt] = $this->signUp('alice_scope');
        [$bobJwt] = $this->signUp('bob_scope');
        $bobProject = $this->json('POST', '/api/projects', ['name' => 'Bob Only'], $bobJwt);

        // Removed scopes are rejected.
        $this->json('POST', '/api/users/me/tokens', [
            'name' => 'Legacy',
            'scopes' => ['scenes:write'],
        ], $aliceJwt);
        self::assertSame(400, $this->httpStatus());

        // Another user's projectId is rejected.
        $this->json('POST', '/api/users/me/tokens', [
            'name' => 'Foreign Project',
            'scopes' => ['projects:read'],
            'projectIds' => [$bobProject['id']],
        ], $aliceJwt);
        self::assertSame(400, $this->httpStatus());
    }

    public function testOAuthRejectsUnsafeRedirectUris(): void
    {
        $badUris = [
            'https://example.com/callback#frag',
            'https://trusted.com@evil.com/callback',
            'http://example.com/callback',
            'https://example.com/'.str_repeat('a', 500),
            "https://example.com/cb\r\n",
        ];

        foreach ($badUris as $uri) {
            $this->json('POST', '/api/oauth/register', [
                'client_name' => 'Bad Client',
                'redirect_uris' => [$uri],
            ]);
            self::assertSame(400, $this->httpStatus(), "Expected 400 for redirect_uri: $uri");
        }
    }

    public function testOAuth21PkceFullFlow(): void
    {
        // 1. Discovery metadata is public.
        $meta = $this->json('GET', '/.well-known/oauth-authorization-server');
        self::assertSame(200, $this->httpStatus());
        self::assertContains('S256', $meta['code_challenge_methods_supported']);
        self::assertStringEndsWith('/oauth/authorize', $meta['authorization_endpoint']);
        self::assertStringEndsWith('/api/oauth/token', $meta['token_endpoint']);

        // 2. Dynamic Client Registration.
        $reg = $this->json('POST', '/api/oauth/register', [
            'client_name' => 'Antigravity MCP',
            'redirect_uris' => ['http://127.0.0.1:43210/callback'],
        ]);
        self::assertSame(201, $this->httpStatus());
        self::assertStringStartsWith('omg_client_', $reg['client_id']);

        // 3. Logged-in user inspects client and clicks "Allow".
        [$jwt] = $this->signUp('oauth_user');
        $this->json('POST', '/api/projects', ['name' => 'OAuth World'], $jwt);

        $info = $this->json('GET', '/api/oauth/clients/'.$reg['client_id'], null, $jwt);
        self::assertSame(200, $this->httpStatus());
        self::assertSame('Antigravity MCP', $info['clientName']);

        $verifier = bin2hex(random_bytes(32)); // 64 chars
        $challenge = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');

        $auth = $this->json('POST', '/api/oauth/authorize', [
            'client_id' => $reg['client_id'],
            'redirect_uri' => 'http://127.0.0.1:43210/callback',
            'code_challenge' => $challenge,
            'code_challenge_method' => 'S256',
            'state' => 'xyz123',
            'scope' => 'projects:read assets:read',
        ], $jwt);
        self::assertSame(200, $this->httpStatus());
        self::assertNotEmpty($auth['code']);
        self::assertStringContainsString('state=xyz123', $auth['redirectTo']);

        // 4. Wrong PKCE verifier is rejected.
        $this->json('POST', '/api/oauth/token', [
            'grant_type' => 'authorization_code',
            'code' => $auth['code'],
            'client_id' => $reg['client_id'],
            'redirect_uri' => 'http://127.0.0.1:43210/callback',
            'code_verifier' => str_repeat('a', 64),
        ]);
        self::assertSame(400, $this->httpStatus());

        // 5. Valid PKCE verifier exchanges code for Bearer token.
        $tokenResp = $this->json('POST', '/api/oauth/token', [
            'grant_type' => 'authorization_code',
            'code' => $auth['code'],
            'client_id' => $reg['client_id'],
            'redirect_uri' => 'http://127.0.0.1:43210/callback',
            'code_verifier' => $verifier,
        ]);
        self::assertSame(200, $this->httpStatus());
        self::assertSame('Bearer', $tokenResp['token_type']);
        self::assertStringStartsWith('omg_pat_', $tokenResp['access_token']);

        // 6. Code cannot be reused.
        $this->json('POST', '/api/oauth/token', [
            'grant_type' => 'authorization_code',
            'code' => $auth['code'],
            'client_id' => $reg['client_id'],
            'redirect_uri' => 'http://127.0.0.1:43210/callback',
            'code_verifier' => $verifier,
        ]);
        self::assertSame(400, $this->httpStatus());

        // 7. Issued OAuth token accesses API.
        $projects = $this->json('GET', '/api/projects', null, $tokenResp['access_token']);
        self::assertSame(200, $this->httpStatus());
        self::assertCount(1, $projects);
        self::assertSame('OAuth World', $projects[0]['name']);
    }

    public function testProjectRevisionEndpointSupportsEtag304(): void
    {
        [$jwt] = $this->signUp('rev_user');
        $project = $this->json('POST', '/api/projects', ['name' => 'Sync Test'], $jwt);

        $rev1 = $this->json('GET', '/api/projects/'.$project['id'].'/revision', null, $jwt);
        self::assertSame(200, $this->httpStatus());
        self::assertNotEmpty($rev1['revision']);
        $etag1 = $this->client->getResponse()->headers->get('ETag');
        self::assertNotNull($etag1);

        // Conditional GET with matching ETag returns 304 Not Modified.
        $this->client->request('GET', '/api/projects/'.$project['id'].'/revision', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
            'HTTP_IF_NONE_MATCH' => $etag1,
        ]);
        self::assertSame(304, $this->httpStatus());

        // Updating project changes revision and invalidates ETag.
        usleep(1000);
        $this->json('PATCH', '/api/projects/'.$project['id'], ['description' => 'Updated by MCP'], $jwt);
        self::assertSame(200, $this->httpStatus());

        $this->client->request('GET', '/api/projects/'.$project['id'].'/revision', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
            'HTTP_IF_NONE_MATCH' => $etag1,
        ]);
        self::assertSame(200, $this->httpStatus());
        $rev2 = json_decode((string) $this->client->getResponse()->getContent(), true);
        self::assertNotSame($rev1['revision'], $rev2['revision']);
    }
}
