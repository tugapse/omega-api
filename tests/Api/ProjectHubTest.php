<?php

namespace App\Tests\Api;

use App\Tests\Support\ApiTestCase;

/** What the projects hub needs: stats, last opened, archive, start scene, a real "modified". */
class ProjectHubTest extends ApiTestCase
{
    public function testListIncludesStatsWithoutTheTrash(): void
    {
        [$token] = $this->signUp();
        $project = $this->createProject($token);
        self::assertSame(['sceneCount' => 0, 'assetCount' => 0, 'sizeBytes' => 0, 'missingFiles' => false], $project['stats']);

        $scene = $this->upload($token, $project['id'], 'Level.scene', '{"a":1}', '/Scenes/Level.scene', 'scene', 'application/json');
        $this->upload($token, $project['id'], 'a.png', '12345', '/Textures/a.png');
        $gone = $this->upload($token, $project['id'], 'b.png', '123', '/Textures/b.png');
        $this->json('DELETE', "/api/projects/{$project['id']}/assets/{$gone['id']}", null, $token);

        $list = $this->json('GET', '/api/projects', null, $token);
        self::assertSame(200, $this->httpStatus());
        self::assertSame(['sceneCount' => 1, 'assetCount' => 2, 'sizeBytes' => 12, 'missingFiles' => false], $list[0]['stats']);
        self::assertSame($list[0]['stats'], $this->json('GET', "/api/projects/{$project['id']}", null, $token)['stats']);
        self::assertNotNull($scene['id']);
    }

    public function testMissingFolderIsReported(): void
    {
        [$token, $user] = $this->signUp();
        $project = $this->createProject($token);
        $this->upload($token, $project['id'], 'a.png', '1', '/Textures/a.png');
        \App\Service\Files::removeTree($this->projectDir($user, $project));

        self::assertTrue($this->json('GET', "/api/projects/{$project['id']}", null, $token)['stats']['missingFiles']);
    }

    public function testOpenedRemembersTheSceneWithoutModifying(): void
    {
        [$token] = $this->signUp();
        $project = $this->createProject($token);
        self::assertNull($project['lastOpenedAt']);
        $scene = $this->upload($token, $project['id'], 'Level.scene', '{}', '/Scenes/Level.scene', 'scene', 'application/json');
        $modified = $this->json('GET', "/api/projects/{$project['id']}", null, $token)['updatedAt'];
        usleep(1100000);

        $opened = $this->json('POST', "/api/projects/{$project['id']}/opened", ['sceneId' => $scene['id']], $token);
        self::assertSame(200, $this->httpStatus(), json_encode($opened));
        self::assertSame($scene['id'], $opened['lastSceneId']);
        self::assertSame('Level.scene', $opened['lastSceneName']);
        self::assertSame('Level.scene', $this->json('GET', '/api/projects', null, $token)[0]['lastSceneName']);
        $this->json('DELETE', "/api/projects/{$project['id']}/assets/{$scene['id']}", null, $token);
        self::assertNull($this->json('GET', "/api/projects/{$project['id']}", null, $token)['lastSceneName']);
        $modified = $this->json('GET', "/api/projects/{$project['id']}", null, $token)['updatedAt'];
        $this->json('POST', "/api/projects/{$project['id']}/assets/{$scene['id']}/restore", null, $token);
        $modified = $this->json('GET', "/api/projects/{$project['id']}", null, $token)['updatedAt'];
        usleep(1100000);
        $opened = $this->json('POST', "/api/projects/{$project['id']}/opened", ['sceneId' => $scene['id']], $token);
        self::assertNotNull($opened['lastOpenedAt']);
        self::assertSame($modified, $opened['updatedAt']);

        $this->json('POST', "/api/projects/{$project['id']}/opened", ['sceneId' => '00000000-0000-0000-0000-000000000000'], $token);
        self::assertSame(400, $this->httpStatus());
    }

    public function testAssetChangesTouchTheProject(): void
    {
        [$token] = $this->signUp();
        $project = $this->createProject($token);
        usleep(1100000);
        $this->upload($token, $project['id'], 'a.png', '1', '/Textures/a.png');
        $after = $this->json('GET', "/api/projects/{$project['id']}", null, $token);
        self::assertGreaterThan($project['updatedAt'], $after['updatedAt']);
    }

    public function testArchiveAndStartScene(): void
    {
        [$token] = $this->signUp();
        $project = $this->createProject($token);
        $scene = $this->upload($token, $project['id'], 'Level.scene', '{}', '/Scenes/Level.scene', 'scene', 'application/json');
        $image = $this->upload($token, $project['id'], 'a.png', '1', '/Textures/a.png');

        $archived = $this->json('PATCH', "/api/projects/{$project['id']}", ['status' => 'archived'], $token);
        self::assertSame(200, $this->httpStatus(), json_encode($archived));
        self::assertSame('archived', $archived['status']);
        self::assertSame('My Game', $archived['name']);

        $this->json('PATCH', "/api/projects/{$project['id']}", ['status' => 'deleted'], $token);
        self::assertSame(400, $this->httpStatus());

        $set = $this->json('PATCH', "/api/projects/{$project['id']}", ['settings' => ['startScene' => $scene['id']]], $token);
        self::assertSame($scene['id'], $set['settings']['startScene']);
        self::assertSame('1.0.0', $set['settings']['version']);

        $this->json('PATCH', "/api/projects/{$project['id']}", ['settings' => ['startScene' => $image['id']]], $token);
        self::assertSame(400, $this->httpStatus());

        $renamed = $this->json('PATCH', "/api/projects/{$project['id']}", ['name' => 'Other'], $token);
        self::assertSame($scene['id'], $renamed['settings']['startScene']);

        $cleared = $this->json('PATCH', "/api/projects/{$project['id']}", ['settings' => ['startScene' => null]], $token);
        self::assertNull($cleared['settings']['startScene']);
    }
}
