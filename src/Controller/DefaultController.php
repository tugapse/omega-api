<?php

namespace App\Controller;

use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\KernelInterface;
use Symfony\Component\Routing\Annotation\Route;

class DefaultController extends AbstractController
{
    /**
     * @param KernelInterface $kernel
     */
    public function __construct(private readonly KernelInterface $kernel)
    {
    }

    #[Route('/{ng_route}', name: 'app_default', requirements: ['ng_route' => '^(?!api/).*'], defaults: ['ng_route' => null], priority: -1)]
    public function index(): Response
    {
        $projectDir = $this->kernel->getProjectDir();
        $indexPath = $projectDir . '/public/editor/index.html';

        if (!file_exists($indexPath)) {
            // A simple message for developers. In a real production scenario, you might want a more user-friendly error page.
            return new Response('<h2>Angular application not built yet.</h2><p>Please run the build command: <code>docker-compose run --rm frontend-build</code></p>', Response::HTTP_SERVICE_UNAVAILABLE, ['Content-Type' => 'text/html']);
        }

        return new Response(file_get_contents($indexPath));
    }
}