<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/** When a project was last opened, and on which scene (the projects hub). */
final class Version20261201000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Projects.LastOpenedAt and LastSceneId';
    }

    public function up(Schema $schema): void
    {
        $projects = $schema->getTable('Projects');
        $projects->addColumn('LastOpenedAt', 'string', ['length' => 40, 'notnull' => false]);
        $projects->addColumn('LastSceneId', 'string', ['length' => 36, 'notnull' => false]);
    }

    public function down(Schema $schema): void
    {
        $projects = $schema->getTable('Projects');
        $projects->dropColumn('LastOpenedAt');
        $projects->dropColumn('LastSceneId');
    }
}
