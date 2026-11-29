<?php

namespace App\Tests\Api;

use App\Tests\Support\ApiTestCase;
use Doctrine\ORM\EntityManagerInterface;

class AuthTest extends ApiTestCase
{
    public function testHealthIsPublic(): void
    {
        $body = $this->json('GET', '/api/health');
        self::assertSame(200, $this->httpStatus());
        self::assertSame('Healthy', $body['status']);
        self::assertSame('Omega API', $body['service']);
    }

    public function testRegisterLoginAndMe(): void
    {
        $user = $this->json('POST', '/api/auth/register', ['username' => 'claude_test', 'email' => 'c@example.com', 'password' => 'secret123']);
        self::assertSame(201, $this->httpStatus());
        self::assertMatchesRegularExpression('/^[0-9a-f-]{36}$/', $user['id']);
        self::assertSame(['theme' => 'dark', 'notificationsEnabled' => true, 'editorSettings' => []], $user['preferences']);
        self::assertMatchesRegularExpression('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{7}Z$/', $user['createdAt']);
        self::assertDirectoryExists(static::storageRoot().'/'.$user['id']);

        $login = $this->json('POST', '/api/auth/login', ['username' => 'claude_test', 'password' => 'secret123']);
        self::assertSame(200, $this->httpStatus());
        self::assertSame('bearer', $login['tokenType']);
        self::assertSame($login['token'], $login['accessToken']);

        $me = $this->json('GET', '/api/users/me', null, $login['accessToken']);
        self::assertSame(200, $this->httpStatus());
        self::assertSame($user['id'], $me['id']);
    }

    public function testEmptyEditorSettingsStayAnObject(): void
    {
        [$token] = $this->signUp();
        $this->json('GET', '/api/users/me/preferences', null, $token);
        self::assertStringContainsString('"editorSettings":{}', (string) $this->client->getResponse()->getContent());
    }

    public function testDuplicateUserIsRejected(): void
    {
        $this->signUp('bob');
        $body = $this->json('POST', '/api/auth/register', ['username' => 'bob', 'email' => 'other@example.com', 'password' => 'secret123']);
        self::assertSame(400, $this->httpStatus());
        self::assertSame('User with this email or username already exists', $body['detail']);
    }

    public function testRegisterValidation(): void
    {
        $body = $this->json('POST', '/api/auth/register', ['username' => 'a!', 'email' => 'nope', 'password' => '123']);
        self::assertSame(400, $this->httpStatus());
        self::assertArrayHasKey('Username', $body['errors']);
        self::assertArrayHasKey('Email', $body['errors']);
        self::assertArrayHasKey('Password', $body['errors']);
        self::assertNotEmpty($body['detail']);
    }

    public function testWrongPassword(): void
    {
        $this->signUp('carol');
        $body = $this->json('POST', '/api/auth/login', ['username' => 'carol', 'password' => 'wrong-password']);
        self::assertSame(401, $this->httpStatus());
        self::assertSame('Invalid credentials', $body['detail']);
    }

    public function testProtectedRoutesNeedAToken(): void
    {
        $body = $this->json('GET', '/api/projects');
        self::assertSame(401, $this->httpStatus());
        self::assertSame('Not authenticated', $body['detail']);

        $this->json('GET', '/api/projects', null, 'not-a-jwt');
        self::assertSame(401, $this->httpStatus());
    }

    /** Hashes written by omega-api-cs (BCrypt.Net, $2a$) must keep working. */
    public function testBcryptHashFromCSharpVerifies(): void
    {
        [, $user] = $this->signUp('dave', 'pa55word');
        $em = static::getContainer()->get(EntityManagerInterface::class);
        $em->getConnection()->executeStatement('UPDATE Users SET PasswordHash = :h WHERE Id = :id', [
            'h' => '$2a$'.substr(password_hash('pa55word', PASSWORD_BCRYPT, ['cost' => 4]), 4),
            'id' => $user['id'],
        ]);

        $this->json('POST', '/api/auth/login', ['username' => 'dave', 'password' => 'pa55word']);
        self::assertSame(200, $this->httpStatus());
    }

    /** A token as omega-api-cs issues it (same secret) is accepted; a wrong issuer is not. */
    public function testTokenIssuedByCSharpIsAccepted(): void
    {
        [, $user] = $this->signUp('erin');

        $this->json('GET', '/api/users/me', null, $this->csharpStyleToken($user['id'], 'OmegaApi', 'OmegaClient'));
        self::assertSame(200, $this->httpStatus());

        $this->json('GET', '/api/users/me', null, $this->csharpStyleToken($user['id'], 'someone-else', 'OmegaClient'));
        self::assertSame(401, $this->httpStatus());
    }

    private function csharpStyleToken(string $userId, string $iss, string $aud): string
    {
        $b64 = fn (string $s) => rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
        $now = time();
        $header = $b64(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
        $payload = $b64(json_encode([
            'unique_name' => 'erin', 'nameid' => $userId, 'sub' => $userId,
            'nbf' => $now, 'exp' => $now + 3600, 'iat' => $now, 'iss' => $iss, 'aud' => $aud,
        ]));
        $sig = $b64(hash_hmac('sha256', "$header.$payload", (string) getenv('JWT_SECRET'), true));

        return "$header.$payload.$sig";
    }
}
