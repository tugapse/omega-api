<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Users, Projects and Assets with the same tables and columns as omega-api-cs
 * (EF Core). Written with the schema API so it runs on SQLite and MySQL/MariaDB.
 * A database created by omega-api-cs already has these tables: then this
 * migration is skipped and the database is used as is.
 */
final class Version20261127000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Users, Projects and Assets (omega-api-cs schema)';
    }

    public function preUp(Schema $schema): void
    {
        $this->skipIf($schema->hasTable('Users'), 'Tables already exist (database created by omega-api-cs).');
    }

    public function up(Schema $schema): void
    {
        $users = $schema->createTable('Users');
        $users->addColumn('Id', 'string', ['length' => 36]);
        $users->addColumn('Username', 'string', ['length' => 255]);
        $users->addColumn('Email', 'string', ['length' => 255]);
        $users->addColumn('PasswordHash', 'string', ['length' => 255]);
        $users->addColumn('CreatedAt', 'string', ['length' => 40]);
        $users->addColumn('UpdatedAt', 'string', ['length' => 40]);
        $users->addColumn('Preferences', 'text');
        $users->setPrimaryKey(['Id']);
        $users->addUniqueIndex(['Username'], 'IX_Users_Username');
        $users->addUniqueIndex(['Email'], 'IX_Users_Email');

        $projects = $schema->createTable('Projects');
        $projects->addColumn('Id', 'string', ['length' => 36]);
        $projects->addColumn('Slug', 'string', ['length' => 255]);
        $projects->addColumn('OwnerId', 'string', ['length' => 36]);
        $projects->addColumn('Name', 'string', ['length' => 255]);
        $projects->addColumn('Description', 'text', ['notnull' => false]);
        $projects->addColumn('Status', 'string', ['length' => 50]);
        $projects->addColumn('CreatedAt', 'string', ['length' => 40]);
        $projects->addColumn('UpdatedAt', 'string', ['length' => 40]);
        $projects->addColumn('Settings', 'text');
        $projects->setPrimaryKey(['Id']);
        $projects->addIndex(['Slug'], 'IX_Projects_Slug');
        $projects->addIndex(['OwnerId'], 'IX_Projects_OwnerId');
        $projects->addForeignKeyConstraint('Users', ['OwnerId'], ['Id'], ['onDelete' => 'CASCADE'], 'FK_Projects_Users_OwnerId');

        $assets = $schema->createTable('Assets');
        $assets->addColumn('Id', 'string', ['length' => 36]);
        $assets->addColumn('ProjectId', 'string', ['length' => 36]);
        $assets->addColumn('Filename', 'string', ['length' => 255]);
        $assets->addColumn('VirtualPath', 'string', ['length' => 700]);
        $assets->addColumn('AssetType', 'string', ['length' => 50]);
        $assets->addColumn('MimeType', 'string', ['length' => 255]);
        $assets->addColumn('SizeBytes', 'bigint');
        $assets->addColumn('Sha256', 'string', ['length' => 64]);
        $assets->addColumn('CreatedAt', 'string', ['length' => 40]);
        $assets->addColumn('UpdatedAt', 'string', ['length' => 40]);
        $assets->setPrimaryKey(['Id']);
        $assets->addUniqueIndex(['ProjectId', 'VirtualPath'], 'IX_Assets_ProjectId_VirtualPath');
        $assets->addForeignKeyConstraint('Projects', ['ProjectId'], ['Id'], ['onDelete' => 'CASCADE'], 'FK_Assets_Projects_ProjectId');
    }

    public function down(Schema $schema): void
    {
        $schema->dropTable('Assets');
        $schema->dropTable('Projects');
        $schema->dropTable('Users');
    }
}
