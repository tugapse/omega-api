<?php

namespace App\Tests\Service;

use App\Service\AssetTypes;
use PHPUnit\Framework\TestCase;

final class AssetTypesTest extends TestCase
{
    public function testReliefRecipesAreTextJsonDocuments(): void
    {
        self::assertSame('relief', AssetTypes::assetType('Terrain/Valley.relief'));
        self::assertTrue(AssetTypes::isText('Terrain/Valley.relief'));
        self::assertSame('application/json', AssetTypes::mimeType('Terrain/Valley.relief'));
    }

    public function testTheirBinaryIsRaw(): void
    {
        self::assertSame('raw', AssetTypes::assetType('Terrain/Valley.relief.bin'));
        self::assertFalse(AssetTypes::isText('Terrain/Valley.relief.bin'));
    }

    public function testPropRecipesAreTextJsonDocumentsAndTheirBakeIsRaw(): void
    {
        self::assertSame('prop', AssetTypes::assetType('Props/Boulder.prop'));
        self::assertTrue(AssetTypes::isText('Props/Boulder.prop'));
        self::assertSame('application/json', AssetTypes::mimeType('Props/Boulder.prop'));
        self::assertSame('raw', AssetTypes::assetType('Props/Boulder.prop.bin'));
        self::assertFalse(AssetTypes::isText('Props/Boulder.prop.bin'));
    }

    public function testQualityProfilesAreTextJsonDocuments(): void
    {
        self::assertSame('quality', AssetTypes::assetType('Settings/Quality.quality'));
        self::assertTrue(AssetTypes::isText('Settings/Quality.quality'));
        self::assertSame('application/json', AssetTypes::mimeType('Settings/Quality.quality'));
    }
}
