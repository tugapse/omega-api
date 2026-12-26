<?php

namespace App\Tests\Api;

use App\Service\Files;
use App\Tests\Support\ApiTestCase;
use Symfony\Component\HttpFoundation\File\UploadedFile;

/** A project exported by the editor, made a template in the backoffice. */
class AdminTemplatesTest extends ApiTestCase
{
    private string $zip;
    private string $admin;
    private string $user;

    protected function setUp(): void
    {
        parent::setUp();
        Files::removeTree(static::storageRoot().'/templates');
        $this->zip = (string) tempnam(sys_get_temp_dir(), 'zip');
        [$this->admin] = $this->signUpAdmin();
        [$this->user] = $this->signUp();
    }

    protected function tearDown(): void
    {
        Files::removeTree(static::storageRoot().'/templates');
        @unlink($this->zip);
        parent::tearDown();
    }

    public function testAZipBecomesATemplateProjectsStartFrom(): void
    {
        $this->exportGame();
        $found = $this->send('/api/admin/templates/inspect');
        self::assertSame(200, $this->httpStatus(), json_encode($found));
        self::assertSame(['space-race-2', 'Space Race 2!', 'Fast', '2d', 3, false], [$found['id'], $found['name'], $found['description'], $found['dimension'], $found['files'], $found['exists']]);
        self::assertNull($this->listed('space-race-2'), 'Inspecting changes nothing');

        $done = $this->send('/api/admin/templates', ['id' => 'race', 'name' => 'Race', 'description' => '', 'order' => -5, 'category' => 'template', 'dimension' => 'both']);
        self::assertSame(201, $this->httpStatus(), json_encode($done));
        self::assertSame([], $done['missing']);
        self::assertTrue($done['template']['custom']);
        self::assertDirectoryExists(static::storageRoot().'/templates/race/Files');
        self::assertDirectoryDoesNotExist(static::storageRoot().'/templates/race/Files.new');

        self::assertSame(
            ['id' => 'race', 'name' => 'Race', 'description' => null, 'order' => -5, 'category' => 'template', 'dimension' => 'both', 'preview' => false],
            $this->listed('race'),
        );

        // Its references point at the new project's own files.
        $project = $this->createProject($this->user, ['name' => 'Mine', 'template' => 'race']);
        $assets = array_column($this->json('GET', "/api/projects/{$project['id']}/assets", null, $this->user)['assets'], null, 'virtualPath');
        $this->json('GET', "/api/projects/{$project['id']}/assets/{$assets['Scenes/Level.scene']['id']}/text", null, $this->user);
        self::assertStringContainsString('asset://'.$assets['Textures/wood.png']['id'], $this->client->getInternalResponse()->getContent());
        self::assertSame($assets['Scenes/Level.scene']['id'], $project['settings']['startScene']);
    }

    public function testReplacingMustBeAskedForAndKeepsWhatIsNotGiven(): void
    {
        $this->exportGame();
        $this->send('/api/admin/templates', ['id' => 'race', 'name' => 'Race', 'order' => 7]);
        $this->json('PATCH', '/api/admin/templates/race', ['description' => 'Edited'], $this->admin);

        $this->send('/api/admin/templates', ['id' => 'race']);
        self::assertSame(400, $this->httpStatus());
        $done = $this->send('/api/admin/templates', ['id' => 'race', 'name' => 'Race II', 'replace' => true]);
        self::assertSame(201, $this->httpStatus(), json_encode($done));
        self::assertSame(['Race II', 'Edited', 7], [$done['template']['name'], $done['template']['description'], $done['template']['order']]);
    }

    public function testAnImportedTemplateComesBeforeTheApisOwnUntilItIsDeleted(): void
    {
        $original = $this->listed('bowling');
        $this->exportGame();
        $this->send('/api/admin/templates', ['id' => 'bowling', 'name' => 'Other', 'replace' => true]);
        self::assertSame('Other', $this->listed('bowling')['name']);
        self::assertTrue($this->managed('bowling')['replacesShipped']);

        $this->json('DELETE', '/api/admin/templates/bowling', null, $this->admin);
        self::assertSame(200, $this->httpStatus());
        self::assertSame($original, $this->listed('bowling'));

        $this->json('DELETE', '/api/admin/templates/bowling', null, $this->admin);
        self::assertSame(400, $this->httpStatus(), 'The API\'s own cannot be deleted');
        $this->json('DELETE', '/api/admin/templates/nope', null, $this->admin);
        self::assertSame(404, $this->httpStatus());
    }

    public function testEditingAndHidingATemplateOfTheApi(): void
    {
        $file = dirname(__DIR__, 2).'/templates/projects/golf/template.json';
        $before = file_get_contents($file);
        $edited = $this->json('PATCH', '/api/admin/templates/golf', ['name' => 'Mini golf', 'hidden' => true], $this->admin);
        self::assertSame(200, $this->httpStatus(), json_encode($edited));
        self::assertSame(['Mini golf', true], [$edited['name'], $edited['hidden']]);
        self::assertNull($this->listed('golf'));
        self::assertNotNull($this->managed('golf'));

        $this->json('PATCH', '/api/admin/templates/golf', ['hidden' => false], $this->admin);
        self::assertSame('Mini golf', $this->listed('golf')['name']);
        self::assertSame($before, file_get_contents($file));

        $this->json('PATCH', '/api/admin/templates/empty', ['hidden' => true], $this->admin);
        self::assertSame(400, $this->httpStatus());
    }

    public function testMissingAssetsAreToldAndCanBeAllowed(): void
    {
        $gone = '00000000-0000-4000-8000-000000000000';
        $this->exportGame("asset://$gone");
        $refused = $this->send('/api/admin/templates', ['id' => 'race']);
        self::assertSame(400, $this->httpStatus());
        self::assertStringContainsString($gone, $refused['detail']);
        self::assertNull($this->listed('race'));

        $done = $this->send('/api/admin/templates', ['id' => 'race', 'allowMissing' => true]);
        self::assertSame(201, $this->httpStatus());
        self::assertStringContainsString($gone, $done['missing'][0]);
    }

    public function testBadInputIsRefused(): void
    {
        file_put_contents($this->zip, 'not a zip');
        $this->send('/api/admin/templates/inspect');
        self::assertSame(400, $this->httpStatus());
        $this->exportGame();
        foreach ([[], ['id' => '../evil'], ['id' => "race\n"], ['id' => str_repeat('a', 61)], ['id' => 'race', 'category' => 'x'], ['id' => 'race', 'dimension' => '4d'], ['id' => 'race', 'name' => ''], ['id' => 'race', 'order' => 'first']] as $options) {
            $this->send('/api/admin/templates', $options);
            self::assertSame(400, $this->httpStatus(), json_encode($options));
        }
        $this->json('POST', '/api/admin/templates', null, $this->admin);
        self::assertSame(400, $this->httpStatus());
        self::assertDirectoryDoesNotExist(static::storageRoot().'/templates');
    }

    /** As the New project dialog sees it. */
    private function listed(string $id): ?array
    {
        return array_column($this->json('GET', '/api/project-templates', null, $this->user), null, 'id')[$id] ?? null;
    }

    private function managed(string $id): ?array
    {
        return array_column($this->json('GET', '/api/admin/templates', null, $this->admin), null, 'id')[$id] ?? null;
    }

    private function send(string $uri, ?array $options = null): mixed
    {
        $copy = $this->zip.'.up';
        copy($this->zip, $copy);
        $file = new UploadedFile($copy, 'game.omega.zip', 'application/zip', null, true);
        $this->client->request('POST', $uri, $options === null ? [] : ['options' => json_encode((object) $options)], ['file' => $file], ['HTTP_AUTHORIZATION' => 'Bearer '.$this->admin]);
        @unlink($copy);

        return json_decode((string) $this->client->getResponse()->getContent(), true);
    }

    private function exportGame(?string $reference = null): void
    {
        $pid = $this->createProject($this->user, ['name' => 'Space Race 2!', 'description' => 'Fast'])['id'];
        $texture = $this->upload($this->user, $pid, 'wood.png', '1', 'Textures/')['id'];
        $scene = $this->upload($this->user, $pid, 'Level.scene', json_encode(['albedo' => $reference ?? "asset://$texture"]), 'Scenes/', 'scene', 'application/json')['id'];
        $this->upload($this->user, $pid, 'Project.project', '{"data":{"dimension":"2d"}}', 'Settings/', 'project', 'application/json');
        $this->json('PATCH', "/api/projects/$pid", ['settings' => ['startScene' => $scene]], $this->user);
        $this->client->request('GET', "/api/projects/$pid/export", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$this->user]);
        self::assertSame(200, $this->httpStatus());
        file_put_contents($this->zip, $this->client->getInternalResponse()->getContent());
    }
}
