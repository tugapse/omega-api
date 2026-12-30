<?php

namespace App\Tests\Api;

use App\Tests\Support\ApiTestCase;

class ProjectTest extends ApiTestCase
{
    public function testTemplatesAreListedInOrder(): void
    {
        [$token] = $this->signUp();
        $templates = $this->json('GET', '/api/project-templates', null, $token);
        self::assertSame(200, $this->httpStatus());
        self::assertSame(['empty', 'starter-2d', 'character-controller', 'bowling', 'platformer', 'mini-rpg', 'golf', 'drift', 'effects', 'canyon-village', 'shader-graph-examples'], array_column($templates, 'id'));
        self::assertSame(['id', 'name', 'description', 'order', 'category', 'dimension', 'preview'], array_keys($templates[0]));
        // The empty project starts 2D or 3D games, the 2D starter 2D ones; the examples are 3D but the Mini RPG.
        self::assertSame(['both', '2d', '3d', '3d', '3d', '2d', '3d', '3d', '3d', '3d', '3d'], array_column($templates, 'dimension'));
        self::assertSame(['template', 'template', 'example', 'example', 'example', 'example', 'example', 'example', 'example', 'example', 'example'], array_column($templates, 'category'));
        self::assertTrue($templates[2]['preview']);
        $this->client->request('GET', '/api/project-templates/starter-2d/preview', [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$token]);
        self::assertSame(200, $this->httpStatus());
        self::assertSame('image/jpeg', $this->client->getResponse()->headers->get('Content-Type'));
        $this->client->request('GET', '/api/project-templates/nope/preview', [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$token]);
        self::assertSame(404, $this->httpStatus());
    }

    public function testCreateEmptyProject(): void
    {
        [$token, $user] = $this->signUp();
        $project = $this->createProject($token, ['name' => 'My  Cool Game!', 'description' => 'd']);

        self::assertSame('my-cool-game', $project['slug']);
        self::assertSame($user['id'], $project['ownerId']);
        self::assertSame('active', $project['status']);
        self::assertSame(['environment' => 'development', 'version' => '1.0.0', 'startScene' => null], $project['settings']);
        foreach (['Scenes', 'Textures', 'Scripts', 'Custom'] as $folder) {
            self::assertDirectoryExists($this->projectDir($user, $project).'/'.$folder);
        }
        self::assertSame(0, $this->json('GET', "/api/projects/{$project['id']}/assets", null, $token)['totalAssets']);
    }

    public function testCreateFromStarter2dTemplateKeepsItsProjectSettings(): void
    {
        [$token, $user] = $this->signUp();
        $project = $this->createProject($token, ['name' => 'Starter', 'template' => 'starter-2d']);

        $index = $this->json('GET', "/api/projects/{$project['id']}/assets", null, $token);
        $byPath = array_column($index['assets'], null, 'virtualPath');
        self::assertSame('project', $byPath['Settings/Project.project']['assetType']);
        self::assertSame('scene', $byPath['Scenes/1 Meadow.scene']['assetType']);
        self::assertSame('code', $byPath['Scripts/player/PlayerController.ts']['assetType']);

        $settings = json_decode(file_get_contents($this->projectDir($user, $project).'/Settings/Project.project'), true);
        self::assertSame('2d', $settings['data']['dimension']);
        $scene = file_get_contents($this->projectDir($user, $project).'/Scenes/1 Meadow.scene');
        self::assertStringNotContainsString('project://', $scene);
        self::assertStringContainsString('asset://'.$byPath['Textures/player.png']['id'], $scene);
    }

    public function testCreateFromTemplateRewritesReferences(): void
    {
        [$token, $user] = $this->signUp();
        $project = $this->createProject($token, ['name' => 'Starter', 'template' => 'starter-2d']);

        $index = $this->json('GET', "/api/projects/{$project['id']}/assets", null, $token);
        $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(dirname(__DIR__, 2).'/templates/projects/starter-2d/Files', \FilesystemIterator::SKIP_DOTS));
        self::assertSame(iterator_count($files), $index['totalAssets']);
        $byPath = array_column($index['assets'], null, 'virtualPath');
        $scene = $byPath['Scenes/1 Meadow.scene'];
        self::assertSame('scene', $scene['assetType']);
        self::assertSame('application/json', $scene['mimeType']);
        self::assertSame('image', $byPath['Textures/tiles.png']['assetType']);
        self::assertSame('image/png', $byPath['Textures/tiles.png']['mimeType']);

        $text = file_get_contents($this->projectDir($user, $project).'/Scenes/1 Meadow.scene');
        self::assertStringNotContainsString('project://', $text);
        self::assertStringContainsString('asset://'.$byPath['Textures/tiles.png']['id'], $text);
        self::assertSame(hash('sha256', $text), $scene['sha256']);
        self::assertSame(strlen($text), $scene['sizeBytes']);
    }

    public function testUnknownTemplateAndValidation(): void
    {
        [$token] = $this->signUp();
        $body = $this->json('POST', '/api/projects', ['name' => 'x', 'template' => 'nope'], $token);
        self::assertSame(400, $this->httpStatus());
        self::assertSame("Unknown project template 'nope'.", $body['detail']);

        $body = $this->json('POST', '/api/projects', ['name' => '', 'settings' => ['version' => '1.0']], $token);
        self::assertSame(400, $this->httpStatus());
        self::assertArrayHasKey('Name', $body['errors']);
        self::assertArrayHasKey('Settings.Version', $body['errors']);
    }

    public function testListGetUpdateDelete(): void
    {
        [$token, $user] = $this->signUp();
        $project = $this->createProject($token);
        $id = $project['id'];

        self::assertSame([$id], array_column($this->json('GET', '/api/projects', null, $token), 'id'));

        $updated = $this->json('PATCH', "/api/projects/$id", ['name' => 'Renamed Game', 'settings' => ['version' => '2.1.0']], $token);
        self::assertSame(200, $this->httpStatus());
        self::assertSame('renamed-game', $updated['slug']);
        self::assertSame(['environment' => 'development', 'version' => '2.1.0', 'startScene' => null], $updated['settings']);
        self::assertSame('Renamed Game', $this->json('GET', "/api/projects/$id", null, $token)['name']);

        $this->upload($token, $id, 'a.png', 'png-bytes', 'Textures');
        $dir = $this->projectDir($user, $project);
        $this->json('DELETE', "/api/projects/$id", null, $token);
        self::assertSame(200, $this->httpStatus());
        self::assertDirectoryDoesNotExist($dir);
        $this->json('GET', "/api/projects/$id", null, $token);
        self::assertSame(404, $this->httpStatus());
    }

    public function testOtherUsersProjectsAreNotFound(): void
    {
        [$alice] = $this->signUp('alice');
        $project = $this->createProject($alice);
        [$bob] = $this->signUp('bob');

        $body = $this->json('GET', "/api/projects/{$project['id']}", null, $bob);
        self::assertSame(404, $this->httpStatus());
        self::assertSame('Project not found', $body['detail']);
        $this->json('DELETE', "/api/projects/{$project['id']}", null, $bob);
        self::assertSame(404, $this->httpStatus());
        $this->json('GET', "/api/projects/{$project['id']}/assets", null, $bob);
        self::assertSame(404, $this->httpStatus());
        self::assertSame([], $this->json('GET', '/api/projects', null, $bob));
    }
}
