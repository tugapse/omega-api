<?php

namespace App\Controller\Admin;

use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;

/**
 * The backoffice's page and its files (admin/). It is under /api because that is what every
 * web server in front of the editor already sends here. Public: what it shows is not.
 */
#[AsController]
class PageController
{
    private const TYPES = ['css' => 'text/css', 'js' => 'text/javascript'];
    private const POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; "
        ."connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'";

    public function __construct(#[Autowire('%kernel.project_dir%/admin')] private readonly string $folder)
    {
    }

    #[Route('/api/admin', methods: ['GET'])]
    public function page(Request $request): Response
    {
        return $this->file($request, 'index.html', 'text/html');
    }

    #[Route('/api/admin/ui/{name}', methods: ['GET'], requirements: ['name' => '[a-z-]+\.(?:css|js)'])]
    public function asset(Request $request, string $name): Response
    {
        return $this->file($request, $name, self::TYPES[pathinfo($name, PATHINFO_EXTENSION)]);
    }

    private function file(Request $request, string $name, string $type): Response
    {
        $path = $this->folder.'/'.$name;
        if (!is_file($path)) {
            throw new NotFoundHttpException('Not found');
        }
        $content = (string) file_get_contents($path);
        $response = new Response($content, 200, [
            'Content-Type' => $type.'; charset=UTF-8',
            'Content-Security-Policy' => self::POLICY,
            'X-Frame-Options' => 'DENY',
            'Cache-Control' => 'no-cache',
        ]);
        $response->setEtag(sha1($content));
        $response->isNotModified($request);

        return $response;
    }
}
