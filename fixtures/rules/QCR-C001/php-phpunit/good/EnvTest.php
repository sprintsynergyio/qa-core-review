<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Prices;

final class EnvTest extends TestCase
{
    protected function tearDown(): void
    {
        putenv('SHOP_BETA_PRICING');
    }

    public function testBetaPricing(): void
    {
        putenv('SHOP_BETA_PRICING=1');
        $this->assertSame(2699, (new Prices())->for('sauce-labs-backpack'), 'beta price');
    }
}
