<?php

namespace App\Tests\Api;

use App\Tests\Support\ApiTestCase;
use Symfony\Component\HttpFoundation\File\UploadedFile;

/** Duplicate, export and import projects. */
class ProjectTransferTest extends ApiTestCase
{
    private const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    /** A project with a scene that uses a texture, a thumbnail, an empty folder, a start scene and a file in the trash. */
    private function sampleProject(string $token): array
    {
        $project = $this->createProject($token, ['name' => 'Original', 'description' => 'd']);
        $pid = $project['id'];
        $tex = $this->upload($token, $pid, 'wood.png', base64_decode(self::PNG), '/Textures/wood.png');
        $scene = $this->upload($token, $pid, 'Level.scene', json_encode(['albedo' => 'asset://'.$tex['id'], 'mesh' => 'asset://'.$tex['id'].'#mesh/0']), '/Scenes/Level.scene', 'scene', 'application/json');
        $gone = $this->upload($token, $pid, 'old.png', '1', '/Textures/old.png');
        $this->json('DELETE', "/api/projects/$pid/assets/{$gone['id']}", null, $token);
        $this->json('POST', "/api/projects/$pid/assets/folders", ['path' => 'Levels/Empty'], $token);
        $this->json('PATCH', "/api/projects/$pid", ['settings' => ['startScene' => $scene['id']]], $token);
        $this->client->request('PUT', "/api/projects/$pid/assets/{$scene['id']}/thumbnail", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$token, 'CONTENT_TYPE' => 'image/png'], base64_decode(self::PNG));

        return [$project, $tex, $scene];
    }

    /** The copy's scene text, its asset index, and the copy. */
    private function inspect(string $token, array $copy): array
    {
        $index = $this->json('GET', "/api/projects/{$copy['id']}/assets", null, $token);
        $byPath = array_column($index['assets'], null, 'virtualPath');
        $this->client->request('GET', "/api/projects/{$copy['id']}/assets/{$byPath['Scenes/Level.scene']['id']}/text", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$token]);

        return [json_decode($this->client->getInternalResponse()->getContent(), true), $index, $byPath];
    }

    public function testDuplicateCopiesEverythingWithNewIds(): void
    {
        [$token] = $this->signUp();
        [$project, $tex, $scene] = $this->sampleProject($token);

        $copy = $this->json('POST', "/api/projects/{$project['id']}/duplicate", [], $token);
        self::assertSame(201, $this->httpStatus(), json_encode($copy));
        self::assertSame('Original copy', $copy['name']);
        self::assertSame('d', $copy['description']);
        self::assertSame(2, $copy['stats']['assetCount']);

        [$text, $index, $byPath] = $this->inspect($token, $copy);
        $newTex = $byPath['Textures/wood.png']['id'];
        self::assertNotSame($tex['id'], $newTex);
        self::assertSame(['albedo' => 'asset://'.$newTex, 'mesh' => 'asset://'.$newTex.'#mesh/0'], $text);
        self::assertSame($byPath['Scenes/Level.scene']['id'], $copy['settings']['startScene']);
        self::assertContains('Levels/Empty', $index['folders']);
        self::assertArrayHasKey('thumbnailAt', $byPath['Scenes/Level.scene']);
        self::assertSame($byPath['Scenes/Level.scene']['id'], $copy['thumbnail']['assetId']);
        self::assertSame([], $this->json('GET', "/api/projects/{$copy['id']}/assets/trash", null, $token)['assets']);

        // The original is untouched.
        self::assertSame($scene['id'], $this->json('GET', "/api/projects/{$project['id']}", null, $token)['settings']['startScene']);

        $named = $this->json('POST', "/api/projects/{$project['id']}/duplicate", ['name' => 'Second'], $token);
        self::assertSame('Second', $named['name']);
    }

    public function testExportThenImport(): void
    {
        [$token] = $this->signUp();
        [$project, $tex] = $this->sampleProject($token);

        $this->client->request('GET', "/api/projects/{$project['id']}/export", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$token]);
        self::assertSame(200, $this->httpStatus());
        self::assertSame('application/zip', $this->client->getInternalResponse()->getHeader('Content-Type'));
        $zipFile = tempnam(sys_get_temp_dir(), 'zip');
        file_put_contents($zipFile, $this->client->getInternalResponse()->getContent());
        $zip = new \ZipArchive();
        self::assertTrue($zip->open($zipFile));
        $manifest = json_decode($zip->getFromName('manifest.json'), true);
        self::assertSame('omega-project', $manifest['format']);
        self::assertCount(2, $manifest['assets']);
        self::assertNotFalse($zip->getFromName('files/Textures/wood.png'));
        $zip->close();

        $imported = $this->importZip($token, $zipFile, ['name' => 'Imported']);
        self::assertSame(201, $this->httpStatus(), json_encode($imported));
        self::assertSame('Imported', $imported['name']);
        [$text, $index, $byPath] = $this->inspect($token, $imported);
        self::assertSame('asset://'.$byPath['Textures/wood.png']['id'], $text['albedo']);
        self::assertNotSame($tex['id'], $byPath['Textures/wood.png']['id']);
        self::assertContains('Levels/Empty', $index['folders']);
        self::assertSame($byPath['Scenes/Level.scene']['id'], $imported['settings']['startScene']);

        // Without a name, the zip's.
        self::assertSame('Original', $this->importZip($token, $zipFile)['name']);
    }

    public function testImportRejectsBadZipsAndLeavesNothing(): void
    {
        [$token] = $this->signUp();
        $notZip = tempnam(sys_get_temp_dir(), 'zip');
        file_put_contents($notZip, 'hello');
        $this->importZip($token, $notZip);
        self::assertSame(400, $this->httpStatus());

        $plain = tempnam(sys_get_temp_dir(), 'zip');
        $zip = new \ZipArchive();
        $zip->open($plain, \ZipArchive::OVERWRITE);
        $zip->addFromString('readme.txt', 'x');
        $zip->close();
        $this->importZip($token, $plain);
        self::assertSame(400, $this->httpStatus());

        $evil = tempnam(sys_get_temp_dir(), 'zip');
        $zip = new \ZipArchive();
        $zip->open($evil, \ZipArchive::OVERWRITE);
        $zip->addFromString('manifest.json', json_encode(['format' => 'omega-project', 'version' => 1, 'name' => 'Evil', 'assets' => [['id' => 'a', 'path' => '../../etc/x.txt']]]));
        $zip->addFromString('files/../../etc/x.txt', 'x');
        $zip->close();
        $this->importZip($token, $evil);
        self::assertSame(400, $this->httpStatus());

        // Invalid thumbnail entry path outside thumbnails/ is rejected.
        $badThumb = tempnam(sys_get_temp_dir(), 'zip');
        $zip = new \ZipArchive();
        $zip->open($badThumb, \ZipArchive::OVERWRITE);
        $zip->addFromString('manifest.json', json_encode([
            'format' => 'omega-project',
            'version' => 1,
            'name' => 'BadThumb',
            'assets' => [['id' => 'a', 'path' => 'Scenes/a.scene', 'type' => 'scene', 'thumbnail' => '../secret.png']],
        ]));
        $zip->addFromString('files/Scenes/a.scene', '{}');
        $zip->close();
        $this->importZip($token, $badThumb);
        self::assertSame(400, $this->httpStatus());

        // Oversized manifest.json (> 2 MiB) is rejected via bounded stream read.
        $bigManifest = tempnam(sys_get_temp_dir(), 'zip');
        $zip = new \ZipArchive();
        $zip->open($bigManifest, \ZipArchive::OVERWRITE);
        $zip->addFromString('manifest.json', str_repeat(' ', 2 * 1024 * 1024 + 128));
        $zip->close();
        $this->importZip($token, $bigManifest);
        self::assertSame(400, $this->httpStatus());

        self::assertSame([], $this->json('GET', '/api/projects', null, $token));
    }

    private function importZip(string $token, string $zipFile, array $fields = []): mixed
    {
        $file = new UploadedFile($zipFile, 'project.omega.zip', 'application/zip', null, true);
        $this->client->request('POST', '/api/projects/import', $fields, ['file' => $file], ['HTTP_AUTHORIZATION' => 'Bearer '.$token]);

        return json_decode((string) $this->client->getResponse()->getContent(), true);
    }
}
