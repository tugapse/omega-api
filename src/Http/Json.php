<?php

namespace App\Http;

use Symfony\Component\HttpFoundation\JsonResponse;

final class Json
{
    public static function response(mixed $data, int $status = 200): JsonResponse
    {
        $response = new JsonResponse(null, $status);
        $response->setEncodingOptions(JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION);

        return $response->setData($data);
    }
}
