<?php

namespace App\Tests\Api;

use App\Tests\Support\ApiTestCase;
use Symfony\Component\HttpFoundation\File\UploadedFile;

/** Projects downloaded and sent with links that work once, as the MCP tools do. */
final class TransferLinksTest extends ApiTestCase
{
    public function testAProjectGoesFromOneAccountToAnotherThroughMcp(): void
    {
        [$alice] = $this->signUp('alice');
        [$bob] = $this->signUp('bob');
        $project = $this->createProject($alice);
        $this->upload($alice, $project['id'], 'a.png', 'picture', 'Textures/a.png');

        $export = $this->tool($alice, 'project_export', ['projectId' => $project['id']]);
        self::assertStringEndsWith('.omega.zip', $export['filename']);
        self::assertStringContainsString($export['url'], $export['command']);
        $this->client->request('HEAD', $export['url']);
        self::assertSame(404, $this->httpStatus());
        $zip = $this->download($export['url']);

        $import = $this->tool($bob, 'project_import', ['name' => 'From Alice']);
        $this->client->request('POST', $import['url']);
        self::assertSame(400, $this->httpStatus(), 'A request without the file does not use up the link.');
        $made = $this->send($import['url'], $zip);
        self::assertSame(201, $this->httpStatus(), json_encode($made));
        self::assertSame('From Alice', $made['name']);

        $assets = $this->json('GET', "/api/projects/{$made['id']}/assets", null, $bob);
        self::assertContains('Textures/a.png', array_column($assets['assets'], 'virtualPath'));
        self::assertCount(1, $this->json('GET', '/api/projects', null, $alice));

        // Both links are used up.
        $this->client->request('GET', $export['url']);
        self::assertSame(404, $this->httpStatus());
        $this->send($import['url'], $zip);
        self::assertSame(404, $this->httpStatus());
        self::assertCount(1, $this->json('GET', '/api/projects', null, $bob));
    }

    public function testALinkDoesOnlyWhatItWasMadeFor(): void
    {
        [$token] = $this->signUp();
        $project = $this->createProject($token);
        $import = $this->json('POST', '/api/projects/import-link', ['name' => 'Copy'], $token);
        self::assertSame(201, $this->httpStatus());
        $this->client->request('GET', $import['url']);
        self::assertSame(404, $this->httpStatus());

        $export = $this->json('POST', "/api/projects/{$project['id']}/export-link", null, $token);
        self::assertSame(201, $this->httpStatus());
        $this->send($export['url'], $this->notAZip());
        self::assertSame(404, $this->httpStatus());

        // The project is gone by the time the link is opened.
        $this->json('DELETE', "/api/projects/{$project['id']}", null, $token);
        $this->client->request('GET', $export['url']);
        self::assertSame(404, $this->httpStatus());

        $this->send($import['url'], $this->notAZip());
        self::assertSame(400, $this->httpStatus());
        $this->client->request('GET', '/api/transfers/'.str_repeat('0', 64));
        self::assertSame(404, $this->httpStatus());
    }

    public function testLinksNeedTheScopesOfWhatTheyDo(): void
    {
        [$jwt] = $this->signUp();
        [$other] = $this->signUp('other');
        $mine = $this->createProject($jwt)['id'];
        $second = $this->createProject($jwt, ['name' => 'Second'])['id'];

        $export = fn (string $token, string $id): int => $this->statusOf($token, "/api/projects/$id/export-link");
        $import = fn (string $token): int => $this->statusOf($token, '/api/projects/import-link');
        $reader = $this->tokenWith($jwt, ['projects:read', 'assets:read']);
        $namesOnly = $this->tokenWith($jwt, ['projects:read']);
        $oneProject = $this->tokenWith($jwt, ['projects:read', 'projects:write', 'assets:read'], [$mine]);

        self::assertSame([201, 403], [$export($reader, $mine), $import($reader)]);
        self::assertSame([403, 403], [$export($namesOnly, $mine), $import($namesOnly)]);
        self::assertSame([201, 404, 403], [$export($oneProject, $mine), $export($oneProject, $second), $import($oneProject)]);
        self::assertSame(404, $export($other, $mine));
        self::assertSame(201, $import($this->tokenWith($jwt, ['projects:write'])));

        // The same over MCP.
        $denied = fn (string $token, string $tool, array $arguments): bool => $this->rpc($token, $tool, $arguments)['result']['isError'] ?? false;
        self::assertFalse($denied($reader, 'project_export', ['projectId' => $mine]));
        self::assertTrue($denied($reader, 'project_import', []));
        self::assertTrue($denied($namesOnly, 'project_export', ['projectId' => $mine]));
        self::assertTrue($denied($oneProject, 'project_export', ['projectId' => $second]));
        self::assertTrue($denied($oneProject, 'project_import', []));
        self::assertTrue($denied($other, 'project_export', ['projectId' => $mine]));
    }

    private function statusOf(string $token, string $path): int
    {
        $this->json('POST', $path, null, $token);

        return $this->httpStatus();
    }

    /** @param list<string> $scopes */
    private function tokenWith(string $jwt, array $scopes, ?array $projectIds = null): string
    {
        $made = $this->json('POST', '/api/users/me/tokens', array_filter(['name' => 'test', 'scopes' => $scopes, 'projectIds' => $projectIds]), $jwt);
        self::assertSame(201, $this->httpStatus(), json_encode($made));

        return (string) $made['token'];
    }

    private function rpc(string $token, string $tool, array $arguments): array
    {
        return $this->json('POST', '/mcp', ['jsonrpc' => '2.0', 'id' => 1, 'method' => 'tools/call', 'params' => ['name' => $tool, 'arguments' => (object) $arguments]], $token);
    }

    private function tool(string $token, string $tool, array $arguments): array
    {
        $answer = $this->rpc($token, $tool, $arguments);
        self::assertArrayHasKey('result', $answer, json_encode($answer));

        return $answer['result']['structuredContent'] ?? json_decode($answer['result']['content'][0]['text'], true);
    }

    private function download(string $url): string
    {
        ob_start();
        $this->client->request('GET', $url);
        ob_end_clean();
        self::assertSame(200, $this->httpStatus());
        $path = tempnam(sys_get_temp_dir(), 'zip');
        file_put_contents($path, $this->client->getInternalResponse()->getContent());

        return $path;
    }

    private function send(string $url, string $zip): mixed
    {
        $this->client->request('POST', $url, [], ['file' => new UploadedFile($zip, 'project.omega.zip', 'application/zip', null, true)]);

        return json_decode((string) $this->client->getResponse()->getContent(), true);
    }

    private function notAZip(): string
    {
        $path = tempnam(sys_get_temp_dir(), 'zip');
        file_put_contents($path, 'hello');

        return $path;
    }
}
