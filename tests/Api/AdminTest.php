<?php

namespace App\Tests\Api;

use App\Command\UserAdmin;
use App\Entity\User;
use App\Tests\Support\ApiTestCase;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\ArrayInput;
use Symfony\Component\Console\Output\NullOutput;
use Symfony\Component\Console\Style\SymfonyStyle;

/** Who gets into the backoffice, and the limits set there. */
class AdminTest extends ApiTestCase
{
    public function testThePageAndItsFilesArePublic(): void
    {
        $this->client->request('GET', '/api/admin');
        self::assertSame(200, $this->httpStatus());
        self::assertStringContainsString("script-src 'self'", (string) $this->client->getResponse()->headers->get('Content-Security-Policy'));
        preg_match_all('#admin/ui/[a-z.-]+#', (string) $this->client->getResponse()->getContent(), $files);
        self::assertCount(2, $files[0]);
        foreach ($files[0] as $file) {
            $this->client->request('GET', '/api/'.$file);
            self::assertSame(200, $this->httpStatus(), $file);
        }
        foreach (['nope.js', 'index.html', '..%2Fcomposer.json'] as $other) {
            $this->client->request('GET', '/api/admin/ui/'.$other);
            self::assertSame(404, $this->httpStatus(), $other);
        }
    }

    public function testOnlyTheBackofficesOwnLoginGetsIn(): void
    {
        $this->json('GET', '/api/admin/limits');
        self::assertSame(401, $this->httpStatus());

        [$userToken] = $this->signUp('bob');
        $this->json('GET', '/api/admin/limits', null, $userToken);
        self::assertSame(403, $this->httpStatus());
        $this->json('POST', '/api/admin/login', ['username' => 'bob', 'password' => 'secret123']);
        self::assertSame(403, $this->httpStatus());
        $this->json('POST', '/api/admin/login', ['username' => 'bob', 'password' => 'wrong-password']);
        self::assertSame(401, $this->httpStatus());

        // An admin's editor token and API tokens do not get in either.
        [$admin, $editorToken] = $this->signUpAdmin();
        $apiToken = $this->json('POST', '/api/users/me/tokens', ['name' => 'tool'], $editorToken);
        self::assertSame(201, $this->httpStatus(), json_encode($apiToken));
        foreach ([$editorToken, $apiToken['token']] as $token) {
            foreach ([['GET', 'me'], ['GET', 'templates'], ['PUT', 'limits'], ['DELETE', 'templates/empty']] as [$method, $path]) {
                $this->json($method, '/api/admin/'.$path, null, $token);
                self::assertSame(403, $this->httpStatus(), "$method $path");
            }
        }

        self::assertSame('root', $this->json('GET', '/api/admin/me', null, $admin)['username']);
        $claims = json_decode(base64_decode(strtr(explode('.', $admin)[1], '-_', '+/')), true);
        self::assertEqualsWithDelta(time() + 7200, $claims['exp'], 10);
    }

    public function testPromoteAndDemote(): void
    {
        [, $user] = $this->signUp();
        $em = static::getContainer()->get(EntityManagerInterface::class);
        $command = new UserAdmin($em->getRepository(User::class), $em);
        $io = new SymfonyStyle(new ArrayInput([]), new NullOutput());

        self::assertSame(Command::FAILURE, $command->set($io, 'nobody@example.com', true));
        self::assertSame(Command::SUCCESS, $command->set($io, $user['email'], true));
        $token = $this->json('POST', '/api/admin/login', ['username' => 'alice', 'password' => 'secret123'])['token'];
        $this->json('GET', '/api/admin/me', null, $token);
        self::assertSame(200, $this->httpStatus());

        // Demoting takes effect at once, on the sessions that are open too.
        self::assertSame(Command::SUCCESS, $command->set($io, $user['email'], false));
        $this->json('GET', '/api/admin/me', null, $token);
        self::assertSame(403, $this->httpStatus());
    }

    public function testLimitsApplyAndGoBackToTheServers(): void
    {
        [$admin] = $this->signUpAdmin();
        [$user] = $this->signUp();
        $limits = $this->json('GET', '/api/admin/limits', null, $admin)['limits'];
        self::assertSame(['value' => 50, 'serverValue' => 50, 'custom' => false], $limits['maxProjectsPerUser']);

        $set = $this->json('PUT', '/api/admin/limits', ['maxProjectsPerUser' => 1, 'maxAssetBytes' => 4, 'maxUserStorageBytes' => 5_000_000_000], $admin);
        self::assertSame(200, $this->httpStatus(), json_encode($set));
        self::assertSame(['value' => 1, 'serverValue' => 50, 'custom' => true], $set['limits']['maxProjectsPerUser']);
        self::assertEquals(5_000_000_000, $set['limits']['maxUserStorageBytes']['value']);

        $project = $this->createProject($user);
        $this->json('POST', '/api/projects', ['name' => 'Second'], $user);
        self::assertSame(400, $this->httpStatus());
        $this->upload($user, $project['id'], 'big.png', '12345', 'Textures/');
        self::assertSame(400, $this->httpStatus());

        $back = $this->json('PUT', '/api/admin/limits', ['maxProjectsPerUser' => null], $admin)['limits'];
        self::assertSame([false, false, false], array_column($back, 'custom'));
        $this->createProject($user, ['name' => 'Second']);
    }

    public function testBadLimitsChangeNothing(): void
    {
        [$admin] = $this->signUpAdmin();
        foreach ([0, -1, 1.5, '10', true, [1], 2_000_000] as $bad) {
            $this->json('PUT', '/api/admin/limits', ['maxAssetBytes' => 9, 'maxProjectsPerUser' => $bad], $admin);
            self::assertSame(400, $this->httpStatus(), json_encode($bad));
        }
        self::assertFalse($this->json('GET', '/api/admin/limits', null, $admin)['limits']['maxAssetBytes']['custom']);
    }
}
