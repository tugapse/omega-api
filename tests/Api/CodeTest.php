<?php

namespace App\Tests\Api;

use App\Tests\Support\ApiTestCase;
use App\Tests\Support\CodeServiceMock;
use Symfony\Component\HttpClient\Response\MockResponse;

class CodeTest extends ApiTestCase
{
    private string $token;
    private array $user;
    private string $projectId;

    protected function setUp(): void
    {
        parent::setUp();
        [$this->token, $this->user] = $this->signUp();
        $this->projectId = $this->createProject($this->token)['id'];
    }

    public function testTreeIsProxiedWithTheCallersIds(): void
    {
        CodeServiceMock::$queue[] = new MockResponse('{"name":"Scripts","relativePath":"","isDirectory":true,"children":[]}');
        $tree = $this->json('GET', "/api/projects/{$this->projectId}/code/tree", null, $this->token);
        self::assertSame(200, $this->httpStatus());
        self::assertSame('Scripts', $tree['name']);
        self::assertSame("http://code-service.test/api/compiler/{$this->user['id']}/projects/{$this->projectId}/tree", CodeServiceMock::$requests[0]['url']);
    }

    public function testFileCrud(): void
    {
        CodeServiceMock::$queue[] = new MockResponse('{"path":"a.ts","content":"x","language":"typescript"}');
        $file = $this->json('GET', "/api/projects/{$this->projectId}/code/files?path=dir/a b.ts", null, $this->token);
        self::assertSame('typescript', $file['language']);
        self::assertStringEndsWith('/files?path=dir/a%20b.ts', CodeServiceMock::$requests[0]['url']);

        CodeServiceMock::$queue[] = new MockResponse('', ['http_code' => 404]);
        $this->json('GET', "/api/projects/{$this->projectId}/code/files?path=missing.ts", null, $this->token);
        self::assertSame(404, $this->httpStatus());

        $this->json('POST', "/api/projects/{$this->projectId}/code/files", ['path' => 'b.ts'], $this->token);
        self::assertSame(201, $this->httpStatus());
        self::assertSame('{"path":"b.ts","template":"behavior"}', CodeServiceMock::$requests[2]['options']['body']);

        CodeServiceMock::$queue[] = new MockResponse('', ['http_code' => 409]);
        $this->json('POST', "/api/projects/{$this->projectId}/code/files", ['path' => 'b.ts'], $this->token);
        self::assertSame(400, $this->httpStatus());

        $this->json('PUT', "/api/projects/{$this->projectId}/code/files", ['path' => 'b.ts', 'content' => 'code'], $this->token);
        self::assertSame(204, $this->httpStatus());
        $this->json('DELETE', "/api/projects/{$this->projectId}/code/files?path=b.ts", null, $this->token);
        self::assertSame(204, $this->httpStatus());
    }

    public function testCompileReturnsBuildErrorsAs200(): void
    {
        CodeServiceMock::$queue[] = new MockResponse('{"success":false,"errors":[{"text":"oops"}]}', ['http_code' => 400]);
        $result = $this->json('POST', "/api/projects/{$this->projectId}/code/compile", [], $this->token);
        self::assertSame(200, $this->httpStatus());
        self::assertSame('oops', $result['errors'][0]['text']);
        self::assertSame(
            ['projectUuid' => $this->projectId, 'userUuid' => $this->user['id']],
            json_decode(CodeServiceMock::$requests[0]['options']['body'], true),
        );
    }

    public function testBundleAndTypings(): void
    {
        CodeServiceMock::$queue[] = new MockResponse('export default 1;');
        $this->client->request('GET', "/api/projects/{$this->projectId}/code/bundle", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$this->token]);
        self::assertSame(200, $this->httpStatus());
        self::assertSame('application/javascript', $this->client->getResponse()->headers->get('Content-Type'));
        self::assertSame('export default 1;', $this->client->getResponse()->getContent());

        CodeServiceMock::$queue[] = new MockResponse('', ['http_code' => 404]);
        $this->client->request('GET', "/api/projects/{$this->projectId}/code/bundle", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$this->token]);
        self::assertSame(404, $this->httpStatus());

        CodeServiceMock::$queue[] = new MockResponse('declare class Engine {}');
        $this->client->request('GET', "/api/projects/{$this->projectId}/code/engine-typings", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$this->token]);
        self::assertSame('declare class Engine {}', $this->client->getResponse()->getContent());
        self::assertSame('http://code-service.test/api/compiler/engine-typings', CodeServiceMock::$requests[2]['url']);
    }

    public function testUnreachableServiceIsReported(): void
    {
        CodeServiceMock::$queue[] = new MockResponse('', ['error' => 'Connection refused']);
        $this->json('POST', "/api/projects/{$this->projectId}/code/compile", [], $this->token);
        self::assertSame(500, $this->httpStatus());
    }

    public function testOtherUsersProjectsAreNotProxied(): void
    {
        [$bob] = $this->signUp('bob');
        foreach (['tree', 'bundle', 'engine-typings', 'workspace-typings'] as $route) {
            $this->json('GET', "/api/projects/{$this->projectId}/code/$route", null, $bob);
            self::assertSame(404, $this->httpStatus(), $route);
        }
        $this->json('POST', "/api/projects/{$this->projectId}/code/compile", [], $bob);
        self::assertSame(404, $this->httpStatus());
        $this->json('POST', "/api/projects/{$this->projectId}/scripts/compile", [], $bob);
        self::assertSame(404, $this->httpStatus());
        self::assertSame([], CodeServiceMock::$requests);
    }
}
