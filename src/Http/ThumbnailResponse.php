<?php

namespace App\Http;

use App\Service\ThumbnailService;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

final class ThumbnailResponse
{
    /** The picture, revalidated by the browser (it changes on every save). */
    public static function of(string $path): BinaryFileResponse
    {
        $response = new BinaryFileResponse($path, 200, ['Content-Type' => ThumbnailService::mimeOf($path)], false, null, false, true);
        $response->setPrivate();
        $response->headers->addCacheControlDirective('no-cache');

        return $response;
    }
}
