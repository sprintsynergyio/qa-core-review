<?php

namespace Shop\Tests;

use PHPUnit\Framework\Attributes\TestWith;
use PHPUnit\Framework\TestCase;
use Shop\Shipping;

final class ShippingTest extends TestCase
{
    #[TestWith(['domestic', 2, 699])]
    #[TestWith(['eu', 1, 1549])]
    public function testRates(string $zone, int $kilos, int $cents): void
    {
        $quote = (new Shipping())->quote($zone, $kilos);
        $this->assertSame($cents, $quote);
    }
}
