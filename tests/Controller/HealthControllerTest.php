<?php

namespace App\Tests\Controller;

use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

class HealthControllerTest extends WebTestCase
{
    public function testCheckHealth(): void
    {
        
        $client = static::createClient();
        $client->request('GET', '/api/health');

        $this->assertResponseIsSuccessful();
        $this->assertResponseHeaderSame('Content-Type', 'application/json');

        $responseContent = $client->getResponse()->getContent();
        $this->assertJson($responseContent);

        $data = json_decode($responseContent, true);

        $this->assertArrayHasKey('status', $data);
        $this->assertSame('Healthy', $data['status']);

        $this->assertArrayHasKey('timestamp', $data);
        $this->assertIsString($data['timestamp']);

        $this->assertArrayHasKey('service', $data);
        $this->assertSame('Omega API', $data['service']);
    }
}