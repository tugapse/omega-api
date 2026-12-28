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
        self::assertSame('project', AssetTypes::assetType('Settings/Project.project'));
        self::assertTrue(AssetTypes::isText('Settings/Project.project'));
        self::assertSame('application/json', AssetTypes::mimeType('Settings/Project.project'));
        self::assertTrue(AssetTypes::isValidAssetType('project'));
    }

    public function testShaderGraphsAndMaterialsAreTextJsonDocuments(): void
    {
        self::assertSame('shadergraph', AssetTypes::assetType('Shaders/Lava.shadergraph'));
        self::assertTrue(AssetTypes::isText('Shaders/Lava.shadergraph'));
        self::assertSame('application/json', AssetTypes::mimeType('Shaders/Lava.shadergraph'));
        self::assertSame('shadernode', AssetTypes::assetType('Shaders/Hex grid.shadernode'));
        self::assertTrue(AssetTypes::isText('Shaders/Hex grid.shadernode'));
        self::assertSame('application/json', AssetTypes::mimeType('Shaders/Hex grid.shadernode'));
        self::assertSame('animation', AssetTypes::assetType('Animations/Open.anim'));
        self::assertTrue(AssetTypes::isValidAssetType('animation'));
        self::assertTrue(AssetTypes::isText('Animations/Open.anim'));
        self::assertSame('application/json', AssetTypes::mimeType('Animations/Open.anim'));
        self::assertSame('material', AssetTypes::assetType('Materials/Lava.mat'));
        self::assertSame('cubemap', AssetTypes::assetType('Textures/Night.cubemap'));
        self::assertTrue(AssetTypes::isText('Textures/Night.cubemap'));
        self::assertTrue(AssetTypes::isValidAssetType('cubemap'));
        self::assertTrue(AssetTypes::isText('Materials/Lava.mat'));
        self::assertSame('application/json', AssetTypes::mimeType('Materials/Lava.mat'));
        // The compiled graph the game reads is plain JSON.
        self::assertSame('text', AssetTypes::assetType('Shaders/Lava.shader.json'));
    }

    public function testVisualScriptsAreTextJsonDocuments(): void
    {
        self::assertSame('vscript', AssetTypes::assetType('Scripts/Spinner.vscript'));
        self::assertTrue(AssetTypes::isValidAssetType('vscript'));
        self::assertTrue(AssetTypes::isText('Scripts/Spinner.vscript'));
        self::assertSame('application/json', AssetTypes::mimeType('Scripts/Spinner.vscript'));
    }
}
