<?php

namespace App\Tests\Api;

use App\Tests\Support\ApiTestCase;

/** The MCP tools that change a project follow the rules of the API, and say why they refuse. */
final class McpProjectToolsTest extends ApiTestCase
{
    public function testTheStartSceneIsSetAndCleared(): void
    {
        [$token] = $this->signUp('alice');
        $id = $this->createProject($token)['id'];
        $scene = $this->call($token, 'scene_create', ['projectId' => $id, 'name' => 'Level'])['structuredContent']['asset']['id'];

        $this->call($token, 'project_update', ['projectId' => $id, 'startScene' => $scene]);
        self::assertSame($scene, $this->json('GET', "/api/projects/$id", null, $token)['settings']['startScene']);
        $this->call($token, 'project_update', ['projectId' => $id, 'startScene' => '', 'version' => '1.2.3']);
        self::assertSame([null, '1.2.3'], [
            $this->json('GET', "/api/projects/$id", null, $token)['settings']['startScene'],
            $this->json('GET', "/api/projects/$id", null, $token)['settings']['version'],
        ]);
    }

    public function testARefusalHasItsReason(): void
    {
        [$token] = $this->signUp('alice');
        $id = $this->createProject($token)['id'];
        $this->call($token, 'scene_create', ['projectId' => $id, 'name' => 'Level']);

        foreach ([
            ['project_update', ['projectId' => $id, 'environment' => 'moon'], 'Environment must be one of: development, staging, production.'],
            ['project_update', ['projectId' => $id, 'version' => 'one'], 'Version must match'],
            ['project_update', ['projectId' => $id, 'startScene' => $id], 'settings.startScene must be a scene of this project.'],
            ['project_create', ['name' => str_repeat('a', 101)], 'Project name must have 1 to 100 characters.'],
            ['project_get', ['projectId' => 'nope'], 'Project not found.'],
            ['scene_summary', ['projectId' => $id, 'sceneAssetId' => 'nope'], 'Asset not found.'],
            ['scene_create', ['projectId' => $id, 'name' => 'Level'], 'exists'],
        ] as [$tool, $arguments, $reason]) {
            $answer = $this->call($token, $tool, $arguments);
            self::assertTrue($answer['isError'] ?? false, $tool);
            self::assertStringContainsString($reason, $answer['content'][0]['text']);
        }
    }

    private function call(string $token, string $tool, array $arguments): array
    {
        $answer = $this->json('POST', '/mcp', ['jsonrpc' => '2.0', 'id' => 1, 'method' => 'tools/call', 'params' => ['name' => $tool, 'arguments' => $arguments]], $token);
        self::assertArrayHasKey('result', $answer, json_encode($answer));

        return $answer['result'];
    }
}
