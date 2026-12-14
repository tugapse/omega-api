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
}
