<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/** Admins, and the settings they change in the backoffice. */
final class Version20261226000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add IsAdmin to Users, and the Settings table';
    }

    public function up(Schema $schema): void
    {
        $users = $schema->getTable('Users');
        if (!$users->hasColumn('IsAdmin')) {
            $users->addColumn('IsAdmin', 'boolean', ['default' => false, 'notnull' => true]);
        }

        $settings = $schema->createTable('Settings');
        $settings->addColumn('Name', 'string', ['length' => 190]);
        $settings->addColumn('Value', 'text');
        $settings->addColumn('UpdatedAt', 'string', ['length' => 40]);
        $settings->setPrimaryKey(['Name']);
    }

    public function down(Schema $schema): void
    {
        $schema->dropTable('Settings');
        $schema->getTable('Users')->dropColumn('IsAdmin');
    }
}
