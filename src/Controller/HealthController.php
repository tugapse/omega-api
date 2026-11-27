<?php

namespace App\Controller;

use App\Http\Json;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Routing\Attribute\Route;

#[AsController]
class HealthController
{
    #[Route('/api/health', methods: ['GET'])]
    public function __invoke(): JsonResponse
    {
        return Json::response([
            'status' => 'Healthy',
            'timestamp' => \App\Util\Timestamp::now(),
            'service' => 'Omega API',
        ]);
    }
}
