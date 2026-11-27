<?php

namespace App\Controller;

use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Annotation\Route;

#[Route('/api/health')]
class HealthController extends AbstractController
{
    /**
     * @return JsonResponse
     */
    #[Route('', name: 'health_check', methods: ['GET'])]
    public function checkHealth(): JsonResponse
    {
        $timestamp = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));

        return $this->json([
            'status' => 'Healthy',
            'timestamp' => $timestamp->format('Y-m-d\TH:i:s.v\Z'),
            'service' => 'Omega API',
        ]);
    }
}