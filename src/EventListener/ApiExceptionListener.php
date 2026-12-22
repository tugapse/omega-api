<?php

namespace App\EventListener;

use App\Http\Json;
use App\Http\ValidationException;
use Psr\Log\LoggerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Doctrine\DBAL\Exception\ConnectionException;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\KernelEvents;

/** Every error under /api comes back as JSON {detail} with the right status. */
#[AsEventListener(event: KernelEvents::EXCEPTION, priority: -10)]
final class ApiExceptionListener
{
    public function __construct(
        private readonly LoggerInterface $logger,
        #[Autowire('%kernel.debug%')] private readonly bool $debug,
    ) {
    }

    public function __invoke(ExceptionEvent $event): void
    {
        if (!str_starts_with($event->getRequest()->getPathInfo(), '/api')) {
            return;
        }

        $e = $event->getThrowable();
        if ($e instanceof ValidationException) {
            $event->setResponse(Json::response([
                'title' => 'One or more validation errors occurred.',
                'status' => 400,
                'detail' => $e->getMessage(),
                'errors' => $e->errors,
            ], 400));

            return;
        }

        if ($e instanceof HttpExceptionInterface) {
            $status = $e->getStatusCode();
            $detail = $e->getMessage() !== '' ? $e->getMessage() : (\Symfony\Component\HttpFoundation\Response::$statusTexts[$status] ?? 'Error');
            // Unmatched routes and methods: don't echo Symfony's internal wording.
            if ($e instanceof \Symfony\Component\HttpKernel\Exception\NotFoundHttpException && $e->getPrevious() instanceof \Symfony\Component\Routing\Exception\ResourceNotFoundException) {
                $detail = 'Not found';
            }
            $response = Json::response(['detail' => $detail], $status);
            $response->headers->add($e->getHeaders());
            $event->setResponse($response);

            return;
        }

        // The database refused the connection: on shared hosting, too many new connections in one
        // second. The request did nothing; tell the client to try again in a moment.
        if ($e instanceof ConnectionException) {
            $this->logger->warning('Database connection refused: {message}', ['message' => $e->getMessage()]);
            $response = Json::response(['detail' => 'The service is busy. Try again in a moment.'], 503);
            $response->headers->set('Retry-After', '1');
            $event->setResponse($response);

            return;
        }

        $this->logger->error('Unhandled exception: {message}', ['message' => $e->getMessage(), 'exception' => $e]);
        $event->setResponse(Json::response([
            'detail' => $this->debug ? $e->getMessage() : 'An unexpected error occurred.',
        ], 500));
    }
}
