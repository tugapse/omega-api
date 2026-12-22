<?php

namespace App\EventListener;

use App\Security\ProductionSecretValidator;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;

#[AsEventListener(event: KernelEvents::REQUEST, priority: 256)]
final class ProductionSecretGuardListener
{
    private bool $checked = false;

    public function __construct(
        private readonly ProductionSecretValidator $validator,
        #[Autowire('%kernel.environment%')] private readonly string $env,
        #[Autowire(env: 'APP_SECRET')] private readonly string $appSecret,
        #[Autowire(env: 'JWT_SECRET')] private readonly string $jwtSecret,
    ) {
    }

    public function __invoke(RequestEvent $event): void
    {
        if ($this->checked || !$event->isMainRequest()) {
            return;
        }
        $this->validator->validate($this->env, $this->appSecret, $this->jwtSecret);
        $this->checked = true;
    }
}
