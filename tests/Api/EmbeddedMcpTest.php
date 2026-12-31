<?php

namespace App\Tests\Api;

use App\Tests\Support\ApiTestCase;

/**
 * Verifies the embedded /mcp endpoint served directly by omega-api via tugapse/omega-mcp + DirectApiBackend.
 */
final class EmbeddedMcpTest extends ApiTestCase
{
    private int $rpcId = 1;

    public function testHealthMetadataAndUnauthorizedChallenge(): void
    {
        $health = $this->json('GET', '/mcp/health');
        self::assertSame(200, $this->httpStatus());
        self::assertSame('Healthy', $health['status'] ?? null);
        self::assertSame('embedded', $health['mode'] ?? null);

        $meta = $this->json('GET', '/.well-known/oauth-protected-resource');
        self::assertSame(200, $this->httpStatus());
        self::assertStringEndsWith('/mcp', (string) ($meta['resource'] ?? ''));
        self::assertContains('projects:read', $meta['scopes_supported'] ?? []);

        $this->json('POST', '/mcp', ['jsonrpc' => '2.0', 'id' => 1, 'method' => 'tools/list']);
        self::assertSame(401, $this->httpStatus());
        $wwwAuth = (string) $this->client->getResponse()->headers->get('WWW-Authenticate');
        self::assertStringContainsString('resource_metadata=', $wwwAuth);
    }

    public function testFullInProcessMcpWorkflowWithJwt(): void
    {
        [$jwt] = $this->signUp('mcp_user');

        $toolsList = $this->mcpRpc($jwt, 'tools/list');
        $names = array_column($toolsList['result']['tools'] ?? [], 'name');
        self::assertGreaterThanOrEqual(79, count($names));
        self::assertContains('project_settings_update', $names);
        self::assertContains('package_install', $names);
        self::assertContains('vscript_inspect', $names);

        // Create project, settings, cubemap, scene, behaviours, scripts, graphs, and package — all in-process
        $project = $this->callTool($jwt, 'project_create', ['name' => 'Embedded MCP Game']);
        $projectId = (string) $project['id'];

        $settings = $this->callTool($jwt, 'project_settings_update', [
            'projectId' => $projectId,
            'patch' => ['dimension' => '3d', 'sortingLayers' => ['Default', 'HUD']],
        ]);
        self::assertSame(['Default', 'HUD'], $settings['document']['data']['sortingLayers']);

        $cube = $this->callTool($jwt, 'cubemap_create', [
            'projectId' => $projectId,
            'virtualPath' => 'Textures/Sky',
            'sides' => ['front' => 'builtin://white'],
        ]);
        $cubeId = (string) $cube['asset']['id'];

        $scene = $this->callTool($jwt, 'scene_create', [
            'projectId' => $projectId,
            'name' => 'Main',
            'virtualPath' => 'Scenes/Main.scene',
        ]);
        $sceneId = (string) $scene['asset']['id'];

        $fx = $this->callTool($jwt, 'entity_create', [
            'projectId' => $projectId,
            'sceneAssetId' => $sceneId,
            'name' => 'PostFX',
        ])['entity'];
        $this->callTool($jwt, 'behaviour_add', [
            'projectId' => $projectId,
            'sceneAssetId' => $sceneId,
            'entity' => $fx['uuid'],
            'className' => 'PostProcessVolume',
            'properties' => ['global' => true, 'bloom' => ['enabled' => true]],
        ]);
        $val = $this->callTool($jwt, 'scene_validate', ['projectId' => $projectId, 'sceneAssetId' => $sceneId]);
        self::assertTrue($val['valid']);

        $script = $this->callTool($jwt, 'script_create', [
            'projectId' => $projectId,
            'path' => 'Packages/kit/Helper.ts',
            'template' => 'class',
        ]);
        $scripts = $this->callTool($jwt, 'script_list', ['projectId' => $projectId]);
        self::assertContains('Packages/kit/Helper.ts', array_column($scripts['scripts'], 'virtualPath'));

        $pkg = $this->callTool($jwt, 'package_create', [
            'projectId' => $projectId,
            'assetIds' => [$script['id'], $cubeId],
            'name' => 'Starter Kit',
        ]);
        $pkgId = (string) $pkg['id'];
        $installed = $this->callTool($jwt, 'package_install', ['projectId' => $projectId, 'packageId' => $pkgId]);
        self::assertSame($pkgId, $installed['packageId']);
        $this->callTool($jwt, 'package_delete', ['packageId' => $pkgId, 'confirm' => true]);

        $this->callTool($jwt, 'project_delete', [
            'projectId' => $projectId,
            'confirm' => true,
            'confirmName' => 'Embedded MCP Game',
        ]);
    }

    public function testPatScopesAndProjectRestrictionAreEnforced(): void
    {
        [$jwt] = $this->signUp('pat_owner');
        $p1 = $this->json('POST', '/api/projects', ['name' => 'Allowed Project'], $jwt);
        $p2 = $this->json('POST', '/api/projects', ['name' => 'Hidden Project'], $jwt);
        self::assertSame(201, $this->httpStatus());

        $patResp = $this->json('POST', '/api/users/me/tokens', [
            'name' => 'ReadOnly P1',
            'scopes' => ['projects:read', 'assets:read'],
            'projectIds' => [$p1['id']],
        ], $jwt);
        self::assertSame(201, $this->httpStatus());
        $pat = (string) $patResp['token'];

        // Only p1 is visible in project_list
        $listed = $this->callTool($pat, 'project_list', []);
        self::assertSame([$p1['id']], array_column($listed, 'id'));

        // Cannot access p2 or create new projects with read-only/restricted PAT
        $denied = $this->mcpRpc($pat, 'tools/call', [
            'name' => 'project_create',
            'arguments' => ['name' => 'Forbidden'],
        ]);
        self::assertTrue(
            isset($denied['error']) || (bool) ($denied['result']['isError'] ?? false),
            'Expected project_create to be rejected for read-only/restricted PAT.',
        );
    }

    /** @return array<string, mixed> */
    private function mcpRpc(string $token, string $method, array $params = []): array
    {
        $resp = $this->json('POST', '/mcp', [
            'jsonrpc' => '2.0',
            'id' => $this->rpcId++,
            'method' => $method,
            'params' => $params === [] ? new \stdClass() : $params,
        ], $token);
        self::assertSame(200, $this->httpStatus(), 'MCP call failed: '.json_encode($resp));

        return is_array($resp) ? $resp : [];
    }

    /** @return array<string, mixed> */
    private function callTool(string $token, string $name, array $arguments): array
    {
        $resp = $this->mcpRpc($token, 'tools/call', [
            'name' => $name,
            'arguments' => $arguments === [] ? new \stdClass() : $arguments,
        ]);
        self::assertArrayNotHasKey('error', $resp, "Tool $name error: ".json_encode($resp));
        $result = $resp['result'] ?? [];
        self::assertFalse((bool) ($result['isError'] ?? false), "Tool $name isError: ".json_encode($result));

        if (isset($result['structuredContent']) && is_array($result['structuredContent'])) {
            return $result['structuredContent'];
        }

        return json_decode((string) ($result['content'][0]['text'] ?? '{}'), true, 512, JSON_THROW_ON_ERROR);
    }
}
