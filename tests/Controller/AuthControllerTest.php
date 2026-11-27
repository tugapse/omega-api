<?php

namespace App\Tests\Controller;

use App\Entity\User;
use App\Exception\AuthenticationException;
use App\Exception\UserExistsException;
use App\Interfaces\IAuthService;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\Response;

class AuthControllerTest extends WebTestCase
{
    public function testRegisterWithValidData(): void
    {
        $client = static::createClient();

        $user = new User();
        // In a real scenario, ID would be set by Doctrine. We manually set it for the test.
        $reflection = new \ReflectionClass($user);
        $property = $reflection->getProperty('id');
        $property->setAccessible(true);
        $property->setValue($user, 1);

        $user->setUsername('testuser');
        $user->setEmail('test@example.com');

        $authServiceMock = $this->createMock(IAuthService::class);
        $authServiceMock->expects($this->once())
            ->method('register')
            ->willReturn($user);

        static::getContainer()->set(IAuthService::class, $authServiceMock);

        $client->request(
            'POST',
            '/api/auth/register',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json'],
            json_encode([
                'username' => 'testuser',
                'email' => 'test@example.com',
                'password' => 'password'
            ])
        );

        $this->assertResponseIsSuccessful();
        $this->assertResponseStatusCodeSame(Response::HTTP_CREATED);
        $response = json_decode($client->getResponse()->getContent(), true);
        $this->assertEquals(1, $response['id']);
        $this->assertEquals('testuser', $response['username']);
        $this->assertEquals('test@example.com', $response['email']);
    }

    public function testRegisterWithExistingUser(): void
    {
        $client = static::createClient();

        $authServiceMock = $this->createMock(IAuthService::class);
        $authServiceMock->expects($this->once())
            ->method('register')
            ->willThrowException(new UserExistsException('User with this email or username already exists.'));

        static::getContainer()->set(IAuthService::class, $authServiceMock);

        $client->request(
            'POST',
            '/api/auth/register',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json'],
            json_encode([
                'username' => 'existinguser',
                'email' => 'existing@example.com',
                'password' => 'password'
            ])
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_BAD_REQUEST);
        $response = json_decode($client->getResponse()->getContent(), true);
        $this->assertEquals('User with this email or username already exists.', $response['error']);
    }

    public function testRegisterWithMissingFields(): void
    {
        $client = static::createClient();

        $client->request(
            'POST',
            '/api/auth/register',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json'],
            json_encode([
                'username' => 'testuser',
                // email and password missing
            ])
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_BAD_REQUEST);
        $response = json_decode($client->getResponse()->getContent(), true);
        $this->assertEquals('Missing required fields: username, email, password.', $response['error']);
    }

    public function testLoginWithValidCredentials(): void
    {
        $client = static::createClient();

        $authServiceMock = $this->createMock(IAuthService::class);
        $authServiceMock->expects($this->once())
            ->method('login')
            ->willReturn('some-jwt-token');

        static::getContainer()->set(IAuthService::class, $authServiceMock);

        $client->request(
            'POST',
            '/api/auth/login',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json'],
            json_encode([
                'username' => 'testuser',
                'password' => 'password'
            ])
        );

        $this->assertResponseIsSuccessful();
        $response = json_decode($client->getResponse()->getContent(), true);
        $this->assertArrayHasKey('token', $response);
        $this->assertEquals('some-jwt-token', $response['token']);
    }

    public function testLoginWithInvalidCredentials(): void
    {
        $client = static::createClient();

        $authServiceMock = $this->createMock(IAuthService::class);
        $authServiceMock->expects($this->once())
            ->method('login')
            ->willThrowException(new AuthenticationException('Invalid credentials.'));

        static::getContainer()->set(IAuthService::class, $authServiceMock);

        $client->request(
            'POST',
            '/api/auth/login',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json'],
            json_encode([
                'username' => 'wronguser',
                'password' => 'wrongpassword'
            ])
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_UNAUTHORIZED);
        $response = json_decode($client->getResponse()->getContent(), true);
        $this->assertEquals('Invalid credentials.', $response['error']);
    }

    public function testLoginWithMissingCredentials(): void
    {
        $client = static::createClient();

        $client->request(
            'POST',
            '/api/auth/login',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json'],
            json_encode([
                'username' => 'testuser',
                // password missing
            ])
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_BAD_REQUEST);
        $response = json_decode($client->getResponse()->getContent(), true);
        $this->assertEquals('Missing credentials: username, password.', $response['error']);
    }

    public function testLogout(): void
    {
        $client = static::createClient();

        $client->request('POST', '/api/auth/logout');

        $this->assertResponseIsSuccessful();
        $response = json_decode($client->getResponse()->getContent(), true);
        $this->assertEquals('Logout successful.', $response['message']);
    }
}