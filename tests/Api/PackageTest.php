<?php

namespace App\Tests\Api;

use App\Tests\Support\ApiTestCase;

/** The library of packages: making them, putting them in projects, new versions. */
class PackageTest extends ApiTestCase
{
    private const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    private string $token;
    private array $user;

    protected function setUp(): void
    {
        parent::setUp();
        [$this->token, $this->user] = $this->signUp();
    }

    public function testAPackageGoesToAnotherProjectWithItsReferences(): void
    {
        [$source, $ids] = $this->source();
        $package = $this->package($source, $ids);
        self::assertSame(1, $package['version']);
        self::assertSame(['image' => 1, 'material' => 1, 'prefab' => 1, 'code' => 1], $this->sorted($package['types'], ['image', 'material', 'prefab', 'code']));
        self::assertSame(4, $package['fileCount']);

        // The library does not need the project any more.
        $this->json('DELETE', "/api/projects/$source", null, $this->token);
        self::assertSame($package['id'], $this->json('GET', '/api/packages', null, $this->token)[0]['id']);

        $target = $this->createProject($this->token, ['name' => 'Target']);
        $done = $this->install($target['id'], $package['id']);
        self::assertSame(200, $this->httpStatus(), json_encode($done));
        self::assertSame([4, 0, true, 'Oak', 1], [$done['added'], $done['updated'], $done['scripts'], $done['folder'], $done['version']]);

        $files = $this->files($target['id']);
        self::assertEqualsCanonicalizing(
            ['Packages/Oak/Textures/oak.png', 'Packages/Oak/Materials/Oak.mat', 'Packages/Oak/Materials/Tree.prefab', 'Scripts/Packages/Oak/trees/Tree.ts'],
            array_keys($files),
        );
        self::assertEmpty(array_intersect(array_column($files, 'id'), $ids));
        $text = $this->text($target['id'], $files['Packages/Oak/Materials/Oak.mat']['id']);
        self::assertSame('{"map":"asset:\/\/'.$files['Packages/Oak/Textures/oak.png']['id'].'"}', $text);
        self::assertArrayHasKey('thumbnailAt', $files['Packages/Oak/Materials/Tree.prefab']);
        self::assertSame(hash('sha256', $text), $files['Packages/Oak/Materials/Oak.mat']['sha256']);
        self::assertSame([['packageId' => $package['id'], 'version' => 1, 'folder' => 'Oak']], $this->installed($target['id']));
    }

    public function testAnUpdateKeepsIdsAndPlacesAndAddsWhatIsNew(): void
    {
        [$source, $ids] = $this->source();
        $package = $this->package($source, $ids);
        $target = $this->createProject($this->token, ['name' => 'Target'])['id'];
        $this->install($target, $package['id']);
        $before = $this->files($target);
        // The project moved one file and threw another away.
        $mat = $before['Packages/Oak/Materials/Oak.mat']['id'];
        $this->json('PATCH', "/api/projects/$target/assets/$mat", ['virtualPath' => 'Materials/Mine.mat'], $this->token);
        $this->json('DELETE', "/api/projects/$target/assets/{$before['Packages/Oak/Materials/Tree.prefab']['id']}", null, $this->token);

        $bark = $this->upload($this->token, $source, 'bark.png', '2', 'Textures/')['id'];
        $this->json('PUT', "/api/projects/$source/assets/{$ids['mat']}/text", ['text' => "{\"map\":\"asset://$bark\"}"], $this->token);
        $next = $this->json('PUT', "/api/packages/{$package['id']}/contents", ['projectId' => $source, 'assetIds' => [...array_values($ids), $bark], 'description' => 'v2'], $this->token);
        self::assertSame([200, 2, 5, 'v2'], [$this->httpStatus(), $next['version'], $next['fileCount'], $next['description']]);
        self::assertSame(1, $this->installed($target)[0]['version'], 'a project keeps its version until it is updated');

        $done = $this->install($target, $package['id']);
        self::assertSame([2, 3, 2], [$done['added'], $done['updated'], $done['version']]);
        $after = $this->files($target);
        self::assertSame($mat, $after['Materials/Mine.mat']['id']);
        self::assertSame($before['Packages/Oak/Textures/oak.png']['id'], $after['Packages/Oak/Textures/oak.png']['id']);
        self::assertSame("{\"map\":\"asset://{$after['Packages/Oak/Textures/bark.png']['id']}\"}", $this->text($target, $mat));
        self::assertArrayHasKey('Packages/Oak/Materials/Tree.prefab', $after);
        self::assertCount(5, $after);
    }

    public function testAVersionMadeInAnotherProjectUpdatesTheFirst(): void
    {
        [$source, $ids] = $this->source();
        $package = $this->package($source, $ids);
        $a = $this->createProject($this->token, ['name' => 'A'])['id'];
        $b = $this->createProject($this->token, ['name' => 'B'])['id'];
        $this->install($a, $package['id']);
        $this->install($b, $package['id']);
        $files = $this->files($b);
        $script = $files['Scripts/Packages/Oak/trees/Tree.ts']['id'];
        $this->json('PUT', "/api/projects/$b/assets/$script/text", ['text' => 'changed in B'], $this->token);
        $this->json('PUT', "/api/packages/{$package['id']}/contents", ['projectId' => $b, 'assetIds' => array_column($files, 'id')], $this->token);
        self::assertSame([1, 2], [$this->installed($a)[0]['version'], $this->installed($b)[0]['version']], 'B has what it published');
        self::assertSame([0, 4], array_values(array_intersect_key($this->install($b, $package['id']), ['added' => 1, 'updated' => 1])));

        $before = $this->files($a);
        $done = $this->install($a, $package['id']);
        self::assertSame([0, 4], [$done['added'], $done['updated']]);
        $after = $this->files($a);
        self::assertSame(array_column($before, 'id', 'virtualPath'), array_column($after, 'id', 'virtualPath'));
        self::assertSame('changed in B', $this->text($a, $after['Scripts/Packages/Oak/trees/Tree.ts']['id']));
        self::assertStringContainsString($after['Packages/Oak/Textures/oak.png']['id'], $this->text($a, $after['Packages/Oak/Materials/Oak.mat']['id']));
    }

    public function testInstallingNeverLandsOnTheProjectsFiles(): void
    {
        [$source, $ids] = $this->source();
        $package = $this->package($source, $ids);
        $target = $this->createProject($this->token, ['name' => 'Target'])['id'];
        $this->upload($this->token, $target, 'mine.txt', 'mine', 'Packages/oak/', 'text', 'text/plain');
        self::assertSame('Oak (1)', $this->install($target, $package['id'])['folder']);
        self::assertCount(5, $this->files($target));
    }

    public function testACopyOfAProjectGetsUpdatesToo(): void
    {
        [$source, $ids] = $this->source();
        $package = $this->package($source, $ids);
        $target = $this->createProject($this->token, ['name' => 'Target'])['id'];
        $this->install($target, $package['id']);
        $copy = $this->json('POST', "/api/projects/$target/duplicate", [], $this->token)['id'];
        self::assertSame($this->installed($target), $this->installed($copy));
        self::assertSame([0, 4], array_values(array_intersect_key($this->install($copy, $package['id']), ['added' => 1, 'updated' => 1])));
    }

    public function testNamesPicturesAndDeleting(): void
    {
        [$source, $ids] = $this->source();
        $package = $this->package($source, $ids);
        $body = ['projectId' => $source, 'assetIds' => [$ids['png']]];
        $this->json('POST', '/api/packages', ['name' => 'oak'] + $body, $this->token);
        self::assertSame(409, $this->httpStatus());
        $other = $this->json('POST', '/api/packages', ['name' => 'Pine'] + $body, $this->token);
        $this->json('PATCH', "/api/packages/{$other['id']}", ['name' => 'OAK'], $this->token);
        self::assertSame(409, $this->httpStatus());
        $renamed = $this->json('PATCH', "/api/packages/{$other['id']}", ['name' => 'Birch', 'description' => 'white'], $this->token);
        self::assertSame(['Birch', 'white', 1], [$renamed['name'], $renamed['description'], $renamed['version']]);

        self::assertNull($package['thumbnailAt']);
        $this->client->request('PUT', "/api/packages/{$package['id']}/thumbnail", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$this->token, 'CONTENT_TYPE' => 'image/png'], base64_decode(self::PNG));
        self::assertSame(200, $this->httpStatus());
        $this->client->request('GET', "/api/packages/{$package['id']}/thumbnail", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$this->token]);
        self::assertSame('image/png', $this->client->getResponse()->headers->get('Content-Type'));

        $target = $this->createProject($this->token, ['name' => 'Target'])['id'];
        $this->install($target, $package['id']);
        $this->json('DELETE', "/api/packages/{$package['id']}", null, $this->token);
        self::assertSame(200, $this->httpStatus());
        self::assertSame([], glob(static::storageRoot().'/'.$this->user['id'].'/packages/'.$package['id'].'*'));
        self::assertCount(4, $this->files($target), 'the project keeps its files');
        self::assertSame([], $this->installed($target));
    }

    public function testBadRequestsAndOtherUsers(): void
    {
        [$source, $ids] = $this->source();
        $this->json('POST', '/api/packages', ['name' => 'x', 'projectId' => $source, 'assetIds' => []], $this->token);
        self::assertSame(400, $this->httpStatus());
        $this->json('POST', '/api/packages', ['name' => 'x', 'projectId' => $source, 'assetIds' => ['00000000-0000-4000-8000-000000000000']], $this->token);
        self::assertSame(400, $this->httpStatus());
        self::assertSame([], $this->json('GET', '/api/packages', null, $this->token));

        $package = $this->package($source, $ids);
        [$bob] = $this->signUp('bob');
        $mine = $this->createProject($bob)['id'];
        self::assertSame([], $this->json('GET', '/api/packages', null, $bob));
        foreach ([
            ['POST', "/api/projects/$mine/packages/{$package['id']}", null],
            ['GET', "/api/projects/$source/packages", null],
            ['PATCH', "/api/packages/{$package['id']}", ['name' => 'y']],
            ['DELETE', "/api/packages/{$package['id']}", null],
            ['GET', "/api/packages/{$package['id']}/thumbnail", null],
            ['POST', '/api/packages', ['name' => 'x', 'projectId' => $source, 'assetIds' => [$ids['png']]]],
        ] as [$method, $uri, $body]) {
            $this->json($method, $uri, $body, $bob);
            self::assertSame(404, $this->httpStatus(), "$method $uri");
        }
    }

    public function testApiTokensCannotReachTheLibrary(): void
    {
        [$source, $ids] = $this->source();
        $package = $this->package($source, $ids);
        $pat = $this->json('POST', '/api/users/me/tokens', ['name' => 'mcp', 'projectIds' => [$source]], $this->token);
        self::assertSame(201, $this->httpStatus(), json_encode($pat));
        $secret = array_values(array_filter($pat, static fn ($v) => is_string($v) && strlen($v) > 40))[0];
        $this->json('GET', "/api/projects/$source", null, $secret);
        self::assertSame(200, $this->httpStatus());
        foreach ([['GET', '/api/packages'], ['GET', "/api/projects/$source/packages"], ['POST', "/api/projects/$source/packages/{$package['id']}"]] as [$method, $uri]) {
            $this->json($method, $uri, null, $secret);
            self::assertSame(403, $this->httpStatus(), "$method $uri");
        }
    }

    /** A project with a texture, a material that uses it, a prefab with a picture and a script: [id, asset ids]. */
    private function source(): array
    {
        $pid = $this->createProject($this->token, ['name' => 'Source'])['id'];
        $png = $this->upload($this->token, $pid, 'oak.png', '1', 'Textures/')['id'];
        $mat = $this->upload($this->token, $pid, 'Oak.mat', '{"map":"asset:\/\/'.strtoupper($png).'"}', 'Materials/', 'material', 'application/json')['id'];
        $prefab = $this->upload($this->token, $pid, 'Tree.prefab', "{\"material\":\"asset://$mat\"}", 'Materials/', 'prefab', 'application/json')['id'];
        $script = $this->upload($this->token, $pid, 'Tree.ts', 'export class Tree {}', 'Scripts/trees/', 'code', 'text/plain')['id'];
        $this->client->request('PUT', "/api/projects/$pid/assets/$prefab/thumbnail", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$this->token, 'CONTENT_TYPE' => 'image/png'], base64_decode(self::PNG));

        return [$pid, ['png' => $png, 'mat' => $mat, 'prefab' => $prefab, 'script' => $script]];
    }

    private function package(string $projectId, array $ids): array
    {
        $package = $this->json('POST', '/api/packages', ['projectId' => $projectId, 'assetIds' => array_values($ids), 'name' => ' Oak ', 'description' => 'Trees'], $this->token);
        self::assertSame(201, $this->httpStatus(), json_encode($package));

        return $package;
    }

    private function install(string $projectId, string $packageId): array
    {
        return $this->json('POST', "/api/projects/$projectId/packages/$packageId", null, $this->token);
    }

    /** The project's packages without their dates. */
    private function installed(string $projectId): array
    {
        return array_map(static fn (array $i) => array_diff_key($i, ['installedAt' => 1]), $this->json('GET', "/api/projects/$projectId/packages", null, $this->token));
    }

    /** @return array<string, array> the project's files by path */
    private function files(string $projectId): array
    {
        return array_column($this->json('GET', "/api/projects/$projectId/assets", null, $this->token)['assets'], null, 'virtualPath');
    }

    private function text(string $projectId, string $assetId): string
    {
        $this->client->request('GET', "/api/projects/$projectId/assets/$assetId/text", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$this->token]);

        return (string) $this->client->getInternalResponse()->getContent();
    }

    /** @param string[] $order */
    private function sorted(array $map, array $order): array
    {
        return array_replace(array_flip($order), $map);
    }
}
