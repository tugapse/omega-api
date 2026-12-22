<?php

namespace App\Tests\Api;

use App\Tests\Support\ApiTestCase;

class AssetTest extends ApiTestCase
{
    private string $token;
    private array $user;
    private array $project;
    private string $base;

    protected function setUp(): void
    {
        parent::setUp();
        [$this->token, $this->user] = $this->signUp();
        $this->project = $this->createProject($this->token);
        $this->base = "/api/projects/{$this->project['id']}/assets";
    }

    public function testUploadToFolderAndDownload(): void
    {
        $asset = $this->upload($this->token, $this->project['id'], 'wood.png', 'PNGDATA', 'Textures/');
        self::assertSame(201, $this->httpStatus());
        self::assertSame('Textures/wood.png', $asset['virtualPath']);
        self::assertSame('wood.png', $asset['filename']);
        self::assertSame('image/png', $asset['mimeType']);
        self::assertSame(7, $asset['sizeBytes']);
        self::assertSame(hash('sha256', 'PNGDATA'), $asset['sha256']);
        self::assertFileExists($this->projectDir($this->user, $this->project).'/Textures/wood.png');

        $this->client->request('GET', "{$this->base}/{$asset['id']}", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$this->token]);
        $response = $this->client->getResponse();
        self::assertSame(200, $response->getStatusCode());
        self::assertSame('image/png', $response->headers->get('Content-Type'));
        self::assertSame('nosniff', $response->headers->get('X-Content-Type-Options'));
        self::assertSame("default-src 'none'; sandbox", $response->headers->get('Content-Security-Policy'));
        self::assertStringContainsString('wood.png', (string) $response->headers->get('Content-Disposition'));
        self::assertSame('PNGDATA', $this->client->getInternalResponse()->getContent());
    }

    public function testMimeSpoofingAndInvalidAssetTypeAreHandledSafely(): void
    {
        // Client claims text/html for an SVG/HTML file -> server neutralizes to application/octet-stream.
        $html = $this->upload($this->token, $this->project['id'], 'evil.html', '<script>alert(1)</script>', 'Custom/', 'raw', 'text/html');
        self::assertSame(201, $this->httpStatus());
        self::assertSame('application/octet-stream', $html['mimeType']);

        // Client claims text/html for a PNG -> server derives image/png.
        $png = $this->upload($this->token, $this->project['id'], 'pic.png', 'PNGDATA', 'Textures/', 'image', 'text/html');
        self::assertSame(201, $this->httpStatus());
        self::assertSame('image/png', $png['mimeType']);

        // Unknown asset_type is rejected.
        $this->upload($this->token, $this->project['id'], 'x.png', 'data', 'Textures/', 'invalid_type', 'image/png');
        self::assertSame(400, $this->httpStatus());

        // Oversized virtual path (> 700 chars) is rejected.
        $this->upload($this->token, $this->project['id'], 'x.png', 'data', str_repeat('a/', 360).'x.png');
        self::assertSame(400, $this->httpStatus());
    }

    public function testUploadWithFullPathAndReplace(): void
    {
        $first = $this->upload($this->token, $this->project['id'], 'x.png', 'one', '/Custom/deep/x.png');
        self::assertSame('Custom/deep/x.png', $first['virtualPath']);
        $second = $this->upload($this->token, $this->project['id'], 'x.png', 'second', 'Custom/deep/x.png');
        self::assertSame(201, $this->httpStatus());
        self::assertSame($first['id'], $second['id']);
        self::assertSame(6, $second['sizeBytes']);
        self::assertSame(1, $this->json('GET', $this->base, null, $this->token)['totalAssets']);
    }

    public function testUploadRejectsTraversalAndEmptyFiles(): void
    {
        $body = $this->upload($this->token, $this->project['id'], 'x.png', 'data', '../../escape.png');
        self::assertSame(400, $this->httpStatus());
        self::assertSame('Path traversal detected.', $body['detail']);

        $this->upload($this->token, $this->project['id'], 'x.png', '', 'Textures');
        self::assertSame(400, $this->httpStatus());

        $this->client->request('POST', $this->base, ['virtual_path' => 'a'], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$this->token]);
        self::assertSame(400, $this->httpStatus());
    }

    public function testTextReadAndWrite(): void
    {
        $asset = $this->upload($this->token, $this->project['id'], 'level.scene', '{"a":1}', 'Scenes', 'scene', 'application/json');

        $this->client->request('GET', "{$this->base}/{$asset['id']}/text", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$this->token]);
        self::assertSame('text/plain; charset=utf-8', $this->client->getResponse()->headers->get('Content-Type'));
        self::assertSame('{"a":1}', $this->client->getInternalResponse()->getContent());

        $updated = $this->json('PUT', "{$this->base}/{$asset['id']}/text", ['text' => '{"a":2, "ü":"✓"}'], $this->token);
        self::assertSame(200, $this->httpStatus());
        self::assertSame(hash('sha256', '{"a":2, "ü":"✓"}'), $updated['sha256']);
        self::assertSame('{"a":2, "ü":"✓"}', file_get_contents($this->projectDir($this->user, $this->project).'/Scenes/level.scene'));

        $this->json('PUT', "{$this->base}/{$asset['id']}/text", ['nope' => 1], $this->token);
        self::assertSame(400, $this->httpStatus());
    }

    /** PUT .../raw is multipart; PHP doesn't parse PUT bodies, so the API does. */
    public function testRawReplaceWithMultipartPut(): void
    {
        $asset = $this->upload($this->token, $this->project['id'], 'tex.png', 'old', 'Textures');
        $binary = "\x89PNG\r\n\x1a\n\0\xff--boundary-lookalike\r\n";
        $boundary = '----omegaBoundary123';
        $body = "--$boundary\r\n"
            ."Content-Disposition: form-data; name=\"file\"; filename=\"tex.png\"\r\n"
            ."Content-Type: image/png\r\n\r\n"
            .$binary."\r\n"
            ."--$boundary--\r\n";

        $this->client->request('PUT', "{$this->base}/{$asset['id']}/raw", [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->token,
            'CONTENT_TYPE' => "multipart/form-data; boundary=$boundary",
        ], $body);
        $updated = json_decode((string) $this->client->getResponse()->getContent(), true);
        self::assertSame(200, $this->httpStatus(), json_encode($updated));
        self::assertSame($asset['id'], $updated['id']);
        self::assertSame(strlen($binary), $updated['sizeBytes']);
        self::assertSame($binary, file_get_contents($this->projectDir($this->user, $this->project).'/Textures/tex.png'));
    }

    public function testMoveRetypeAndDeleteCleanFolders(): void
    {
        $dir = $this->projectDir($this->user, $this->project);
        $asset = $this->upload($this->token, $this->project['id'], 'a.txt', 'hi', 'Custom/one/two', 'text', 'text/plain');

        $moved = $this->json('PATCH', "{$this->base}/{$asset['id']}", ['virtualPath' => 'Custom/other/b.txt', 'assetType' => 'code'], $this->token);
        self::assertSame(200, $this->httpStatus());
        self::assertSame('Custom/other/b.txt', $moved['virtualPath']);
        self::assertSame('b.txt', $moved['filename']);
        self::assertSame('code', $moved['assetType']);
        self::assertFileExists("$dir/Custom/other/b.txt");
        self::assertDirectoryDoesNotExist("$dir/Custom/one");
        self::assertDirectoryExists("$dir/Custom");

        $this->json('PATCH', "{$this->base}/{$asset['id']}", ['virtualPath' => '../../../etc/passwd'], $this->token);
        self::assertSame(400, $this->httpStatus());

        $this->json('DELETE', "{$this->base}/{$asset['id']}?permanent=1", null, $this->token);
        self::assertSame(200, $this->httpStatus());
        // Empty folders are removed up to the project root.
        self::assertDirectoryDoesNotExist("$dir/Custom");
        self::assertDirectoryExists($dir);
        $this->json('GET', "{$this->base}/{$asset['id']}", null, $this->token);
        self::assertSame(404, $this->httpStatus());
    }

    public function testOtherUsersAssetsAreNotFound(): void
    {
        $asset = $this->upload($this->token, $this->project['id'], 'a.png', 'data', 'Textures');
        [$bob] = $this->signUp('bob');
        $body = $this->json('GET', "{$this->base}/{$asset['id']}", null, $bob);
        self::assertSame(404, $this->httpStatus());
        self::assertSame('Asset not found', $body['detail']);
        $this->json('DELETE', "{$this->base}/{$asset['id']}", null, $bob);
        self::assertSame(404, $this->httpStatus());
        $this->upload($bob, $this->project['id'], 'b.png', 'data', 'Textures');
        self::assertSame(404, $this->httpStatus());
    }
}
