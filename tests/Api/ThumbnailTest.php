<?php

namespace App\Tests\Api;

use App\Tests\Support\ApiTestCase;

/** Scene and prefab pictures, and the project's picture. */
class ThumbnailTest extends ApiTestCase
{
    /** A 1×1 PNG. */
    private const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    private function putThumb(string $token, string $projectId, string $assetId, string $bytes): mixed
    {
        $this->client->request('PUT', "/api/projects/$projectId/assets/$assetId/thumbnail", [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$token,
            'CONTENT_TYPE' => 'image/png',
        ], $bytes);

        return json_decode((string) $this->client->getResponse()->getContent(), true);
    }

    public function testSceneThumbnailRoundTripAndProjectPicture(): void
    {
        [$token, $user] = $this->signUp();
        $project = $this->createProject($token);
        self::assertNull($project['thumbnail']);
        $scene = $this->upload($token, $project['id'], 'Level.scene', '{}', '/Scenes/Level.scene', 'scene', 'application/json');

        $saved = $this->putThumb($token, $project['id'], $scene['id'], base64_decode(self::PNG));
        self::assertSame(200, $this->httpStatus(), json_encode($saved));
        self::assertNotNull($saved['thumbnailAt']);

        $this->client->request('GET', "/api/projects/{$project['id']}/assets/{$scene['id']}/thumbnail", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$token]);
        self::assertSame(200, $this->httpStatus());
        self::assertSame('image/png', $this->client->getResponse()->headers->get('Content-Type'));

        $list = $this->json('GET', "/api/projects/{$project['id']}/assets", null, $token);
        self::assertSame($saved['thumbnailAt'], $list['assets'][0]['thumbnailAt']);

        $p = $this->json('GET', "/api/projects/{$project['id']}", null, $token);
        self::assertSame($scene['id'], $p['thumbnail']['assetId']);
        $this->client->request('GET', "/api/projects/{$project['id']}/thumbnail", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$token]);
        self::assertSame(200, $this->httpStatus());

        // Not an asset: nothing in the stats or the list.
        self::assertSame(1, $p['stats']['assetCount']);
        self::assertFileExists($this->projectDir($user, $project).'/.thumbnails/'.$scene['id'].'.png');

        // A trashed scene's picture is not the project's; deleting it for good removes the file.
        $this->json('DELETE', "/api/projects/{$project['id']}/assets/{$scene['id']}", null, $token);
        self::assertNull($this->json('GET', "/api/projects/{$project['id']}", null, $token)['thumbnail']);
        $this->client->request('GET', "/api/projects/{$project['id']}/thumbnail", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$token]);
        self::assertSame(404, $this->httpStatus());
        $this->json('DELETE', "/api/projects/{$project['id']}/assets/{$scene['id']}", null, $token);
        self::assertFileDoesNotExist($this->projectDir($user, $project).'/.thumbnails/'.$scene['id'].'.png');
    }

    public function testOnlyImagesForScenesAndPrefabs(): void
    {
        [$token] = $this->signUp();
        $project = $this->createProject($token);
        $scene = $this->upload($token, $project['id'], 'Level.scene', '{}', '/Scenes/Level.scene', 'scene', 'application/json');
        $image = $this->upload($token, $project['id'], 'a.png', base64_decode(self::PNG), '/Textures/a.png');

        $this->putThumb($token, $project['id'], $image['id'], base64_decode(self::PNG));
        self::assertSame(400, $this->httpStatus());
        $this->putThumb($token, $project['id'], $scene['id'], 'not an image');
        self::assertSame(400, $this->httpStatus());
        $this->putThumb($token, $project['id'], $scene['id'], str_repeat('x', 600 * 1024));
        self::assertSame(400, $this->httpStatus());

        $this->client->request('GET', "/api/projects/{$project['id']}/assets/{$scene['id']}/thumbnail", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$token]);
        self::assertSame(404, $this->httpStatus());
    }

    public function testShaderGraphsHaveThumbnails(): void
    {
        [$token] = $this->signUp();
        $project = $this->createProject($token);
        $graph = $this->upload($token, $project['id'], 'Lava.shadergraph', '{}', '/Shaders/Lava.shadergraph', 'shadergraph', 'application/json');

        $saved = $this->putThumb($token, $project['id'], $graph['id'], base64_decode(self::PNG));
        self::assertSame(200, $this->httpStatus());
        self::assertNotNull($saved['thumbnailAt']);
    }

    public function testThumbnailsFolderIsReserved(): void
    {
        [$token] = $this->signUp();
        $project = $this->createProject($token);
        $this->upload($token, $project['id'], 'x.png', '1', '/.thumbnails/x.png');
        self::assertSame(400, $this->httpStatus());
    }
}
