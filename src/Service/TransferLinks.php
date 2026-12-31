<?php

namespace App\Service;

use App\Entity\Project;
use App\Entity\User;
use App\Http\ProjectZip;
use App\Util\Timestamp;
use Psr\Cache\CacheItemPoolInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\Request;

/**
 * Links that download or send one project's zip without a token, for agents that work through MCP: they
 * have no token to show, and the files must not go through the model. A link works once, for a few minutes.
 */
final class TransferLinks
{
    public const TTL_SECONDS = 600;
    private const EXPORT = 'export';
    private const IMPORT = 'import';

    public function __construct(
        #[Autowire(service: 'cache.app')] private readonly CacheItemPoolInterface $cache,
        private readonly PublicOrigin $origin,
    ) {
    }

    /** @return array{url: string, filename: string, expiresAt: string} */
    public function forExport(Request $request, User $user, Project $project): array
    {
        $link = $this->issue($request, ['action' => self::EXPORT, 'userId' => $user->getId(), 'projectId' => $project->getId()]);

        return [...$link, 'filename' => ProjectZip::filename($project)];
    }

    /** @return array{url: string, expiresAt: string} */
    public function forImport(Request $request, User $user, ?string $name): array
    {
        return $this->issue($request, ['action' => self::IMPORT, 'userId' => $user->getId(), 'name' => $name]);
    }

    /** @return array{userId: string, projectId: string}|null Null for a link that is unknown, used or too old. */
    public function redeemExport(string $ticket): ?array
    {
        return $this->redeem($ticket, self::EXPORT);
    }

    /** @return array{userId: string, name: string|null}|null */
    public function redeemImport(string $ticket): ?array
    {
        return $this->redeem($ticket, self::IMPORT);
    }

    /** @param array<string, mixed> $grant */
    private function issue(Request $request, array $grant): array
    {
        $ticket = bin2hex(random_bytes(32));
        $item = $this->cache->getItem($this->key($ticket));
        $this->cache->save($item->set($grant)->expiresAfter(self::TTL_SECONDS));

        return [
            'url' => $this->origin->of($request).$request->getBaseUrl().'/api/transfers/'.$ticket,
            'expiresAt' => Timestamp::afterSeconds(self::TTL_SECONDS),
        ];
    }

    /** @return array<string, mixed>|null */
    private function redeem(string $ticket, string $action): ?array
    {
        $key = $this->key($ticket);
        $item = $this->cache->getItem($key);
        $grant = $item->isHit() ? $item->get() : null;
        if (!is_array($grant) || $grant['action'] !== $action) {
            return null;
        }
        $this->cache->deleteItem($key);

        return $grant;
    }

    /** Only a hash is kept: who reads the cache has no links. */
    private function key(string $ticket): string
    {
        return 'transfer_link_'.hash('sha256', $ticket);
    }
}
