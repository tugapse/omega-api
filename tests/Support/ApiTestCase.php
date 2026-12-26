<?php

namespace App\Tests\Support;

use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\Tools\SchemaTool;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

abstract class ApiTestCase extends WebTestCase
{
    protected KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = static::createClient();
        $this->client->disableReboot();

        $em = static::getContainer()->get(EntityManagerInterface::class);
        $tool = new SchemaTool($em);
        $metadata = $em->getMetadataFactory()->getAllMetadata();
        // Off while the tables go: with them on, SQLite refuses to drop a table when one its rows lead to is gone already.
        $em->getConnection()->executeStatement('PRAGMA foreign_keys = OFF');
        $tool->dropSchema($metadata);
        $tool->createSchema($metadata);
        $em->getConnection()->executeStatement('PRAGMA foreign_keys = ON');

        $rateLimiterCache = static::getContainer()->get('cache.rate_limiter');
        if ($rateLimiterCache instanceof \Psr\Cache\CacheItemPoolInterface) {
            $rateLimiterCache->clear();
        }
    }

    protected static function storageRoot(): string
    {
        return (string) getenv('OMEGA_PROJECTS_STORAGE_ROOT');
    }

    /** Sends JSON and returns the decoded body. */
    protected function json(string $method, string $uri, ?array $body = null, ?string $token = null): mixed
    {
        $server = ['CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json'];
        if ($token !== null) {
            $server['HTTP_AUTHORIZATION'] = 'Bearer '.$token;
        }
        $this->client->request($method, $uri, [], [], $server, $body === null ? '' : json_encode($body));

        return json_decode((string) $this->client->getResponse()->getContent(), true);
    }

    protected function httpStatus(): int
    {
        return $this->client->getResponse()->getStatusCode();
    }

    /** Registers and logs in a user; returns [token, user]. */
    protected function signUp(string $username = 'alice', string $password = 'secret123'): array
    {
        $user = $this->json('POST', '/api/auth/register', ['username' => $username, 'email' => $username.'@example.com', 'password' => $password]);
        self::assertSame(201, $this->httpStatus(), json_encode($user));
        $login = $this->json('POST', '/api/auth/login', ['username' => $username, 'password' => $password]);
        self::assertSame(200, $this->httpStatus());

        return [$login['accessToken'], $user];
    }

    /** Signs up an admin and signs in to the backoffice; returns [its token there, its editor token]. */
    protected function signUpAdmin(string $username = 'root'): array
    {
        [$editorToken, $user] = $this->signUp($username);
        $em = static::getContainer()->get(EntityManagerInterface::class);
        $em->getRepository(\App\Entity\User::class)->find($user['id'])->setAdmin(true);
        $em->flush();
        $login = $this->json('POST', '/api/admin/login', ['username' => $username, 'password' => 'secret123']);
        self::assertSame(200, $this->httpStatus(), json_encode($login));

        return [$login['token'], $editorToken];
    }

    protected function createProject(string $token, array $body = ['name' => 'My Game']): array
    {
        $project = $this->json('POST', '/api/projects', $body, $token);
        self::assertSame(201, $this->httpStatus(), json_encode($project));

        return $project;
    }

    protected function projectDir(array $user, array $project): string
    {
        return static::storageRoot().'/'.$user['id'].'/projects/'.$project['id'];
    }

    /** Uploads a file as multipart; returns the decoded body. */
    protected function upload(string $token, string $projectId, string $name, string $content, string $virtualPath, string $type = 'image', string $mime = 'image/png'): mixed
    {
        $tmp = tempnam(sys_get_temp_dir(), 'up');
        file_put_contents($tmp, $content);
        $file = new \Symfony\Component\HttpFoundation\File\UploadedFile($tmp, $name, $mime, null, true);
        $this->client->request('POST', "/api/projects/$projectId/assets", ['virtual_path' => $virtualPath, 'asset_type' => $type], ['file' => $file], ['HTTP_AUTHORIZATION' => 'Bearer '.$token]);

        return json_decode((string) $this->client->getResponse()->getContent(), true);
    }
}
