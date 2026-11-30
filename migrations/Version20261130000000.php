<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/** Asset trash (DeletedAt, OriginalPath) and explicit asset folders. */
final class Version20261130000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Asset trash and AssetFolders';
    }

    public function up(Schema $schema): void
    {
        $assets = $schema->getTable('Assets');
        $assets->addColumn('DeletedAt', 'string', ['length' => 40, 'notnull' => false]);
        $assets->addColumn('OriginalPath', 'string', ['length' => 700, 'notnull' => false]);

        $folders = $schema->createTable('AssetFolders');
        $folders->addColumn('Id', 'string', ['length' => 36]);
        $folders->addColumn('ProjectId', 'string', ['length' => 36]);
        $folders->addColumn('Path', 'string', ['length' => 700]);
        $folders->addColumn('CreatedAt', 'string', ['length' => 40]);
        $folders->setPrimaryKey(['Id']);
        $folders->addUniqueIndex(['ProjectId', 'Path'], 'IX_AssetFolders_ProjectId_Path');
        $folders->addForeignKeyConstraint('Projects', ['ProjectId'], ['Id'], ['onDelete' => 'CASCADE'], 'FK_AssetFolders_Projects_ProjectId');
    }

    public function down(Schema $schema): void
    {
        $schema->dropTable('AssetFolders');
        $assets = $schema->getTable('Assets');
        $assets->dropColumn('DeletedAt');
        $assets->dropColumn('OriginalPath');
    }
}
