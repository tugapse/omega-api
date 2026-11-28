<?php

namespace App\Tests\Support;

use Symfony\Component\HttpClient\Response\MockResponse;

/** Stands in for omega-code-service: records requests and answers from a queue or with defaults. */
final class CodeServiceMock
{
    /** @var list<array{method: string, url: string, options: array}> */
    public static array $requests = [];

    /** @var list<MockResponse> */
    public static array $queue = [];

    public static function reset(): void
    {
        self::$requests = [];
        self::$queue = [];
    }

    public function __invoke(string $method, string $url, array $options = []): MockResponse
    {
        self::$requests[] = ['method' => $method, 'url' => $url, 'options' => $options];

        return array_shift(self::$queue) ?? new MockResponse('{"ok":true}', ['http_code' => 200]);
    }
}
