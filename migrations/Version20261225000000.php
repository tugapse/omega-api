<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/** The user's library of asset packages, and which ones each project has. */
final class Version20261225000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Packages and PackageInstalls tables';
    }

    public function up(Schema $schema): void
    {
        $packages = $schema->createTable('Packages');
        $packages->addColumn('Id', 'string', ['length' => 36]);
        $packages->addColumn('OwnerId', 'string', ['length' => 36]);
        $packages->addColumn('Name', 'string', ['length' => 100]);
        $packages->addColumn('Description', 'text', ['notnull' => false]);
        $packages->addColumn('Version', 'integer');
        $packages->addColumn('SourceProjectId', 'string', ['length' => 36, 'notnull' => false]);
        $packages->addColumn('Types', 'text');
        $packages->addColumn('SizeBytes', 'bigint');
        $packages->addColumn('StoredBytes', 'bigint');
        $packages->addColumn('CreatedAt', 'string', ['length' => 40]);
        $packages->addColumn('UpdatedAt', 'string', ['length' => 40]);
        $packages->setPrimaryKey(['Id']);
        $packages->addUniqueIndex(['OwnerId', 'Name'], 'IX_Packages_OwnerId_Name');
        $packages->addForeignKeyConstraint('Users', ['OwnerId'], ['Id'], ['onDelete' => 'CASCADE'], 'FK_Packages_Users_OwnerId');

        $installs = $schema->createTable('PackageInstalls');
        $installs->addColumn('Id', 'string', ['length' => 36]);
        $installs->addColumn('ProjectId', 'string', ['length' => 36]);
        $installs->addColumn('PackageId', 'string', ['length' => 36]);
        $installs->addColumn('Version', 'integer');
        $installs->addColumn('Folder', 'string', ['length' => 150]);
        $installs->addColumn('Files', 'text');
        $installs->addColumn('InstalledAt', 'string', ['length' => 40]);
        $installs->setPrimaryKey(['Id']);
        $installs->addUniqueIndex(['ProjectId', 'PackageId'], 'IX_PackageInstalls_ProjectId_PackageId');
        $installs->addIndex(['PackageId'], 'IX_PackageInstalls_PackageId');
        $installs->addForeignKeyConstraint('Projects', ['ProjectId'], ['Id'], ['onDelete' => 'CASCADE'], 'FK_PackageInstalls_Projects_ProjectId');
        $installs->addForeignKeyConstraint('Packages', ['PackageId'], ['Id'], ['onDelete' => 'CASCADE'], 'FK_PackageInstalls_Packages_PackageId');
    }

    public function down(Schema $schema): void
    {
        $schema->dropTable('PackageInstalls');
        $schema->dropTable('Packages');
    }
}
