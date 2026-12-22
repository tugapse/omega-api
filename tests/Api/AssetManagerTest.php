<?php

namespace App\Tests\Api;

use App\Tests\Support\ApiTestCase;

/** Conflicts, trash, folders and usages (the Asset Explorer's API). */
class AssetManagerTest extends ApiTestCase
{
    private string $token;
    private array $user;
    private array $project;
    private string $base;
    private string $dir;

    protected function setUp(): void
    {
        parent::setUp();
        [$this->token, $this->user] = $this->signUp();
        $this->project = $this->createProject($this->token);
        $this->base = "/api/projects/{$this->project['id']}/assets";
        $this->dir = $this->projectDir($this->user, $this->project);
    }

    private function put(string $name, string $content, string $folder, array $extra = []): mixed
    {
        $tmp = tempnam(sys_get_temp_dir(), 'up');
        file_put_contents($tmp, $content);
        $file = new \Symfony\Component\HttpFoundation\File\UploadedFile($tmp, $name, 'application/octet-stream', null, true);
        $this->client->request('POST', $this->base, ['virtual_path' => $folder] + $extra, ['file' => $file], ['HTTP_AUTHORIZATION' => 'Bearer '.$this->token]);

        return json_decode((string) $this->client->getResponse()->getContent(), true);
    }

    private function paths(): array
    {
        $paths = array_map(fn ($a) => $a['virtualPath'], $this->json('GET', $this->base, null, $this->token)['assets']);
        sort($paths);

        return $paths;
    }

    public function testTypeComesFromTheExtension(): void
    {
        self::assertSame('model', $this->put('ship.fbx', 'x', 'Models')['assetType']);
        self::assertSame('image', $this->put('rock.webp', 'x', 'Textures')['assetType']);
        self::assertSame('raw', $this->put('notes.xyz', 'x', '')['assetType']);
        self::assertSame('prefab', $this->put('Ship.prefab', '{}', 'Models')['assetType']);
        // An explicit type still wins (older editors send one).
        self::assertSame('scene', $this->put('a.json', '{}', 'Scenes', ['asset_type' => 'scene'])['assetType']);
    }

    public function testUploadConflictModes(): void
    {
        $first = $this->put('rock.png', 'one', 'Textures');

        $body = $this->put('rock.png', 'two', 'Textures', ['on_conflict' => 'fail']);
        self::assertSame(409, $this->httpStatus());
        self::assertStringContainsString('already exists', $body['detail']);
        self::assertSame('one', file_get_contents("$this->dir/Textures/rock.png"));

        $renamed = $this->put('rock.png', 'two', 'Textures', ['on_conflict' => 'rename']);
        self::assertSame(201, $this->httpStatus());
        self::assertSame('Textures/rock (1).png', $renamed['virtualPath']);
        self::assertSame('rock (1).png', $renamed['filename']);
        self::assertSame('Textures/rock (2).png', $this->put('rock.png', 'three', 'Textures', ['on_conflict' => 'rename'])['virtualPath']);

        $replaced = $this->put('rock.png', 'four', 'Textures', ['on_conflict' => 'replace']);
        self::assertSame($first['id'], $replaced['id']);
        self::assertSame('four', file_get_contents("$this->dir/Textures/rock.png"));

        $this->put('rock.png', 'x', 'Textures', ['on_conflict' => 'nope']);
        self::assertSame(400, $this->httpStatus());
    }

    public function testMoveOntoAnExistingFileNeverOverwrites(): void
    {
        $a = $this->put('a.png', 'AAA', 'Textures');
        $this->put('b.png', 'BBB', 'Textures');

        $body = $this->json('PATCH', "{$this->base}/{$a['id']}", ['virtualPath' => 'Textures/b.png'], $this->token);
        self::assertSame(409, $this->httpStatus(), json_encode($body));
        self::assertSame('AAA', file_get_contents("$this->dir/Textures/a.png"));
        self::assertSame('BBB', file_get_contents("$this->dir/Textures/b.png"));

        $moved = $this->json('PATCH', "{$this->base}/{$a['id']}", ['virtualPath' => 'Textures/b.png', 'onConflict' => 'rename'], $this->token);
        self::assertSame(200, $this->httpStatus());
        self::assertSame('Textures/b (1).png', $moved['virtualPath']);
        self::assertSame('AAA', file_get_contents("$this->dir/Textures/b (1).png"));
        self::assertSame('BBB', file_get_contents("$this->dir/Textures/b.png"));
    }

    public function testInvalidAndReservedNames(): void
    {
        $a = $this->put('a.png', 'x', 'Textures');
        foreach (['Textures/', 'Textures//a.png', '.trash/x.png', 'Tex:tures/a.png', 'Textures/ /a.png'] as $bad) {
            $this->json('PATCH', "{$this->base}/{$a['id']}", ['virtualPath' => $bad], $this->token);
            self::assertSame(400, $this->httpStatus(), $bad);
        }
        $this->put('b.png', 'x', '.trash');
        self::assertSame(400, $this->httpStatus());
    }

    public function testTrashAndRestore(): void
    {
        $a = $this->put('rock.png', 'ROCK', 'Textures');

        $this->json('DELETE', "{$this->base}/{$a['id']}", null, $this->token);
        self::assertSame(200, $this->httpStatus());
        self::assertSame([], $this->paths());
        self::assertFileDoesNotExist("$this->dir/Textures/rock.png");
        self::assertFileExists("$this->dir/.trash/{$a['id']}/rock.png");

        $trash = $this->json('GET', "{$this->base}/trash", null, $this->token)['assets'];
        self::assertCount(1, $trash);
        self::assertSame('Textures/rock.png', $trash[0]['originalPath']);
        self::assertNotEmpty($trash[0]['deletedAt']);

        // The path is free again while the old file is in the trash.
        $this->put('rock.png', 'NEW', 'Textures', ['on_conflict' => 'fail']);
        self::assertSame(201, $this->httpStatus());

        $restored = $this->json('POST', "{$this->base}/{$a['id']}/restore", null, $this->token);
        self::assertSame(200, $this->httpStatus());
        self::assertSame($a['id'], $restored['id']);
        self::assertSame('Textures/rock (1).png', $restored['virtualPath']);
        self::assertArrayNotHasKey('deletedAt', $restored);
        self::assertSame('ROCK', file_get_contents("$this->dir/Textures/rock (1).png"));
        self::assertDirectoryDoesNotExist("$this->dir/.trash");
    }

    public function testDeleteFromTrashAndEmptyTrash(): void
    {
        $a = $this->put('a.png', 'x', 'Textures');
        $b = $this->put('b.png', 'x', 'Textures');
        $this->json('DELETE', "{$this->base}/{$a['id']}", null, $this->token);
        $this->json('DELETE', "{$this->base}/{$a['id']}", null, $this->token);
        self::assertSame(200, $this->httpStatus());
        $this->json('GET', "{$this->base}/{$a['id']}", null, $this->token);
        self::assertSame(404, $this->httpStatus());

        $this->json('DELETE', "{$this->base}/{$b['id']}", null, $this->token);
        $body = $this->json('DELETE', "{$this->base}/trash", null, $this->token);
        self::assertSame(1, $body['removed']);
        self::assertSame([], $this->json('GET', "{$this->base}/trash", null, $this->token)['assets']);
        self::assertDirectoryDoesNotExist("$this->dir/.trash");
    }

    public function testFolders(): void
    {
        $body = $this->json('POST', "{$this->base}/folders", ['path' => '/Models/Cars/'], $this->token);
        self::assertSame(201, $this->httpStatus());
        self::assertSame('Models/Cars', $body['path']);
        self::assertDirectoryExists("$this->dir/Models/Cars");
        self::assertSame(['Models/Cars'], $this->json('GET', $this->base, null, $this->token)['folders']);

        $this->put('red.fbx', 'x', 'Models/Cars');
        $this->put('wood.png', 'x', 'Textures');

        // Rename (move) a folder with its files and empty subfolders.
        $this->json('POST', "{$this->base}/folders", ['path' => 'Models/Cars/Empty'], $this->token);
        $moved = $this->json('PATCH', "{$this->base}/folders", ['from' => 'Models', 'to' => 'Meshes'], $this->token);
        self::assertSame(200, $this->httpStatus(), json_encode($moved));
        self::assertSame(1, $moved['moved']);
        self::assertSame(['Meshes/Cars/red.fbx', 'Textures/wood.png'], $this->paths());
        self::assertSame(['Meshes/Cars', 'Meshes/Cars/Empty'], $this->json('GET', $this->base, null, $this->token)['folders']);
        self::assertFileExists("$this->dir/Meshes/Cars/red.fbx");
        self::assertDirectoryExists("$this->dir/Meshes/Cars/Empty");
        self::assertDirectoryDoesNotExist("$this->dir/Models");

        $this->json('PATCH', "{$this->base}/folders", ['from' => 'Meshes', 'to' => 'Textures'], $this->token);
        self::assertSame(409, $this->httpStatus());
        $this->json('PATCH', "{$this->base}/folders", ['from' => 'Meshes', 'to' => 'Meshes/Cars/In'], $this->token);
        self::assertSame(400, $this->httpStatus());
        $this->json('PATCH', "{$this->base}/folders", ['from' => 'Nope', 'to' => 'Other'], $this->token);
        self::assertSame(404, $this->httpStatus());

        // Deleting a folder trashes its files.
        $body = $this->json('DELETE', "{$this->base}/folders?path=Meshes", null, $this->token);
        self::assertSame(200, $this->httpStatus());
        self::assertSame(1, $body['trashed']);
        self::assertSame(['Textures/wood.png'], $this->paths());
        self::assertSame([], $this->json('GET', $this->base, null, $this->token)['folders']);
        self::assertDirectoryDoesNotExist("$this->dir/Meshes");
        self::assertCount(1, $this->json('GET', "{$this->base}/trash", null, $this->token)['assets']);
    }

    public function testUsagesAndMissingFiles(): void
    {
        $tex = $this->put('wood.png', 'x', 'Textures');
        $this->put('level.scene', '{"url":"asset://'.$tex['id'].'"}', 'Scenes');
        $this->put('other.scene', '{}', 'Scenes');

        $usages = $this->json('GET', "{$this->base}/{$tex['id']}/usages", null, $this->token)['usages'];
        self::assertSame(['Scenes/level.scene'], array_map(fn ($a) => $a['virtualPath'], $usages));

        unlink("$this->dir/Textures/wood.png");
        $assets = $this->json('GET', $this->base, null, $this->token)['assets'];
        $wood = array_values(array_filter($assets, fn ($a) => $a['id'] === $tex['id']))[0];
        self::assertTrue($wood['missing']);
    }

    public function testFolderOperationsEscapeLikeWildcards(): void
    {
        $this->put('one.png', '1', 'a_b');
        $this->put('two.png', '2', 'axb');
        $this->put('three.png', '3', 'a%b');
        $this->put('four.png', '4', 'axyzb');

        $moved = $this->json('PATCH', "{$this->base}/folders", ['from' => 'a_b', 'to' => 'renamed_ab'], $this->token);
        self::assertSame(200, $this->httpStatus(), json_encode($moved));
        self::assertSame(1, $moved['moved']);
        self::assertContains('axb/two.png', $this->paths());
        self::assertContains('renamed_ab/one.png', $this->paths());

        $deleted = $this->json('DELETE', "{$this->base}/folders?path=".urlencode('a%b'), null, $this->token);
        self::assertSame(200, $this->httpStatus(), json_encode($deleted));
        self::assertSame(1, $deleted['trashed']);
        self::assertContains('axyzb/four.png', $this->paths());
    }
}
