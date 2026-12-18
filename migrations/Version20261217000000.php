<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/** API tokens (PATs + OAuth tokens) and OAuth 2.1 + PKCE client/code tables for MCP access. */
final class Version20261217000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'ApiTokens, OAuthClients and OAuthCodes tables';
    }

    public function up(Schema $schema): void
    {
        $tokens = $schema->createTable('ApiTokens');
        $tokens->addColumn('Id', 'string', ['length' => 36]);
        $tokens->addColumn('UserId', 'string', ['length' => 36]);
        $tokens->addColumn('Name', 'string', ['length' => 100]);
        $tokens->addColumn('Source', 'string', ['length' => 20]);
        $tokens->addColumn('ClientId', 'string', ['length' => 64, 'notnull' => false]);
        $tokens->addColumn('Prefix', 'string', ['length' => 24]);
        $tokens->addColumn('TokenHash', 'string', ['length' => 64]);
        $tokens->addColumn('Scopes', 'text');
        $tokens->addColumn('ProjectIds', 'text', ['notnull' => false]);
        $tokens->addColumn('ExpiresAt', 'string', ['length' => 40, 'notnull' => false]);
        $tokens->addColumn('LastUsedAt', 'string', ['length' => 40, 'notnull' => false]);
        $tokens->addColumn('RevokedAt', 'string', ['length' => 40, 'notnull' => false]);
        $tokens->addColumn('CreatedAt', 'string', ['length' => 40]);
        $tokens->setPrimaryKey(['Id']);
        $tokens->addUniqueIndex(['TokenHash'], 'IX_ApiTokens_TokenHash');
        $tokens->addIndex(['UserId'], 'IX_ApiTokens_UserId');
        $tokens->addIndex(['Prefix'], 'IX_ApiTokens_Prefix');
        $tokens->addForeignKeyConstraint('Users', ['UserId'], ['Id'], ['onDelete' => 'CASCADE'], 'FK_ApiTokens_Users_UserId');

        $clients = $schema->createTable('OAuthClients');
        $clients->addColumn('ClientId', 'string', ['length' => 64]);
        $clients->addColumn('ClientName', 'string', ['length' => 120]);
        $clients->addColumn('RedirectUris', 'text');
        $clients->addColumn('CreatedAt', 'string', ['length' => 40]);
        $clients->setPrimaryKey(['ClientId']);

        $codes = $schema->createTable('OAuthCodes');
        $codes->addColumn('CodeHash', 'string', ['length' => 64]);
        $codes->addColumn('ClientId', 'string', ['length' => 64]);
        $codes->addColumn('UserId', 'string', ['length' => 36]);
        $codes->addColumn('RedirectUri', 'string', ['length' => 500]);
        $codes->addColumn('CodeChallenge', 'string', ['length' => 128]);
        $codes->addColumn('Scopes', 'text');
        $codes->addColumn('ProjectIds', 'text', ['notnull' => false]);
        $codes->addColumn('ExpiresAt', 'string', ['length' => 40]);
        $codes->addColumn('UsedAt', 'string', ['length' => 40, 'notnull' => false]);
        $codes->addColumn('CreatedAt', 'string', ['length' => 40]);
        $codes->setPrimaryKey(['CodeHash']);
        $codes->addIndex(['UserId'], 'IX_OAuthCodes_UserId');
        $codes->addForeignKeyConstraint('Users', ['UserId'], ['Id'], ['onDelete' => 'CASCADE'], 'FK_OAuthCodes_Users_UserId');
    }

    public function down(Schema $schema): void
    {
        $schema->dropTable('OAuthCodes');
        $schema->dropTable('OAuthClients');
        $schema->dropTable('ApiTokens');
    }
}
