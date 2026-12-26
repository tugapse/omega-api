<?php

namespace App\Security;

use App\Entity\User;
use Lexik\Bundle\JWTAuthenticationBundle\Event\JWTAuthenticatedEvent;
use Lexik\Bundle\JWTAuthenticationBundle\Events;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\Vote;
use Symfony\Component\Security\Core\Authorization\Voter\Voter;

/**
 * Lets into the backoffice only an admin who signed in there. The editor's token is not enough, nor is an
 * API token: the scripts of a project run in the editor's page, and could use the token they find there.
 */
final class AdminSessionVoter extends Voter
{
    public const ATTRIBUTE = 'ADMIN_SESSION';
    /** The claim of the tokens made by the backoffice's login. */
    public const CLAIM = 'admin_session';

    #[AsEventListener(event: Events::JWT_AUTHENTICATED)]
    public function onAuthenticated(JWTAuthenticatedEvent $event): void
    {
        $event->getToken()->setAttribute(self::CLAIM, ($event->getPayload()[self::CLAIM] ?? null) === true);
    }

    protected function supports(string $attribute, mixed $subject): bool
    {
        return $attribute === self::ATTRIBUTE;
    }

    protected function voteOnAttribute(string $attribute, mixed $subject, TokenInterface $token, ?Vote $vote = null): bool
    {
        $user = $token->getUser();

        return $user instanceof User && $user->isAdmin()
            && $token->hasAttribute(self::CLAIM) && $token->getAttribute(self::CLAIM) === true;
    }
}
