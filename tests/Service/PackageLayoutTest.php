<?php

namespace App\Tests\Service;

use App\Service\PackageLayout;
use PHPUnit\Framework\TestCase;

class PackageLayoutTest extends TestCase
{
    public function testSharedFoldersGoAndScriptsKeepTheirPlaces(): void
    {
        self::assertSame(
            [
                'c' => ['script' => true, 'path' => 'enemies/Bat.ts'],
                'a' => ['script' => false, 'path' => 'Wood/a.png'],
                'b' => ['script' => false, 'path' => 'b.png'],
            ],
            PackageLayout::pack(['a' => 'Art/Textures/Wood/a.png', 'b' => 'Art/Textures/b.png', 'c' => 'Scripts/enemies/Bat.ts']),
        );
        self::assertSame('a.png', PackageLayout::pack(['a' => 'a.png'])['a']['path']);
        self::assertSame('Wood/a.png', PackageLayout::pack(['a' => 'Wood/a.png', 'b' => 'Woods/a.png'])['a']['path']);
    }

    public function testInstalledFilesGoBackToTheirPlace(): void
    {
        $packed = PackageLayout::pack([
            'a' => 'Packages/Bats/bat.png',
            'b' => 'Scripts/Packages/Bats/enemies/Bat.ts',
            'c' => 'Textures/bat.png',
        ], 'Bats');
        self::assertSame(['script' => false, 'path' => 'bat.png'], $packed['a']);
        self::assertSame(['script' => true, 'path' => 'enemies/Bat.ts'], $packed['b']);
        self::assertSame(['script' => false, 'path' => '1/bat.png'], $packed['c']);
    }

    public function testFolderNames(): void
    {
        self::assertSame('Wood - Stone', PackageLayout::folderName('Wood / Stone'));
        self::assertSame('-a.b', PackageLayout::folderName('../a..b.'), 'no way out of the folder');
        self::assertSame('Package', PackageLayout::folderName('..'));
    }
}
