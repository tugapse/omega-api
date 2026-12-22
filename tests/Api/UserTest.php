<?php

namespace App\Tests\Api;

use App\Tests\Support\ApiTestCase;

class UserTest extends ApiTestCase
{
    public function testUpdateProfile(): void
    {
        [$token] = $this->signUp();
        $me = $this->json('PATCH', '/api/users/me', ['username' => 'alice_2'], $token);
        self::assertSame(200, $this->httpStatus());
        self::assertSame('alice_2', $me['username']);
        self::assertSame('alice@example.com', $me['email']);
    }

    public function testUpdateProfileRefusesTakenUsername(): void
    {
        $this->signUp('taken');
        [$token] = $this->signUp('alice');
        $this->json('PATCH', '/api/users/me', ['username' => 'taken'], $token);
        self::assertSame(400, $this->httpStatus());
    }

    public function testPreferencesRoundTrip(): void
    {
        [$token] = $this->signUp();
        $prefs = ['theme' => 'light', 'notificationsEnabled' => false, 'editorSettings' => ['fontSize' => '14', 'grid' => 'on']];
        $saved = $this->json('PUT', '/api/users/me/preferences', $prefs, $token);
        self::assertSame(200, $this->httpStatus());
        self::assertSame($prefs, $saved);
        self::assertSame($prefs, $this->json('GET', '/api/users/me/preferences', null, $token));
        self::assertSame($prefs, $this->json('GET', '/api/users/me', null, $token)['preferences']);

        // Oversized editorSettings is rejected.
        $huge = [];
        for ($i = 0; $i < 205; ++$i) {
            $huge["k$i"] = 'v';
        }
        $this->json('PUT', '/api/users/me/preferences', ['theme' => 'dark', 'notificationsEnabled' => true, 'editorSettings' => $huge], $token);
        self::assertSame(400, $this->httpStatus());
    }
}
