<?php

namespace App\Tests\Security;

use App\Security\ProductionSecretValidator;
use PHPUnit\Framework\TestCase;

class ProductionSecretValidatorTest extends TestCase
{
    public function testNonProdAllowsDefaultSecrets(): void
    {
        $validator = new ProductionSecretValidator();
        $validator->validate('dev', 'change-me', 'change-me-to-a-long-random-string-of-32-chars-or-more');
        $validator->validate('test', 'short', 'short');
        $this->addToAssertionCount(1);
    }

    public function testProdAcceptsStrongSecrets(): void
    {
        $validator = new ProductionSecretValidator();
        $validator->validate('prod', str_repeat('a', 32), str_repeat('b', 64));
        $this->addToAssertionCount(1);
    }

    public function testProdRejectsPlaceholderAppSecret(): void
    {
        $validator = new ProductionSecretValidator();
        $this->expectException(\RuntimeException::class);
        $validator->validate('prod', 'change-me-123456789012345678901234567890', str_repeat('b', 64));
    }

    public function testProdRejectsShortJwtSecret(): void
    {
        $validator = new ProductionSecretValidator();
        $this->expectException(\RuntimeException::class);
        $validator->validate('prod', str_repeat('a', 32), 'too-short');
    }
}
