<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Prices;

final class EnvTest extends TestCase
{
    public function testBetaPricing(): void
    {
        putenv('SHOP_BETA_PRICING=1'); // expect: QCR-C001
        $this->assertSame(2699, (new Prices())->for('sauce-labs-backpack'));
    }
}
