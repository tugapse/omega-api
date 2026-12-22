<?php

namespace App\Tests\EventListener;

use App\EventListener\ApiExceptionListener;
use Doctrine\DBAL\Driver\Exception as DriverException;
use Doctrine\DBAL\Exception\ConnectionException;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\HttpKernelInterface;

final class ApiExceptionListenerTest extends TestCase
{
    public function testARefusedDatabaseConnectionIsA503WithRetryAfter(): void
    {
        $refused = new ConnectionException($this->createStub(DriverException::class), null);
        $event = $this->event($refused);

        (new ApiExceptionListener(new NullLogger(), false))($event);

        $response = $event->getResponse();
        self::assertNotNull($response);
        self::assertSame(503, $response->getStatusCode());
        self::assertSame('1', $response->headers->get('Retry-After'));
        self::assertStringContainsString('busy', (string) $response->getContent());
    }

    public function testAnyOtherErrorIsStillA500(): void
    {
        $event = $this->event(new \RuntimeException('boom'));

        (new ApiExceptionListener(new NullLogger(), false))($event);

        self::assertSame(500, $event->getResponse()?->getStatusCode());
        self::assertStringNotContainsString('boom', (string) $event->getResponse()?->getContent());
    }

    private function event(\Throwable $e): ExceptionEvent
    {
        return new ExceptionEvent(
            $this->createStub(HttpKernelInterface::class),
            Request::create('/api/projects/p/assets/a/text'),
            HttpKernelInterface::MAIN_REQUEST,
            $e,
        );
    }
}
