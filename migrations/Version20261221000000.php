<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/** Adds TokenVersion to Users so JWT sessions can be revoked on logout. */
final class Version20261221000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add TokenVersion column to Users for JWT revocation';
    }

    public function up(Schema $schema): void
    {
        $users = $schema->getTable('Users');
        if (!$users->hasColumn('TokenVersion')) {
            $users->addColumn('TokenVersion', 'integer', ['default' => 1, 'notnull' => true]);
        }
    }

    public function down(Schema $schema): void
    {
        $users = $schema->getTable('Users');
        if ($users->hasColumn('TokenVersion')) {
            $users->dropColumn('TokenVersion');
        }
    }
}
