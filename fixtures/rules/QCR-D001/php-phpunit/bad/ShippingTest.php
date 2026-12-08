<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Shipping;

final class ShippingTest extends TestCase
{
    public function testDomesticRate(): void
    {
        $quote = (new Shipping())->quote('domestic', 2);
        $this->assertSame(699, $quote);
    }

    /** @test */ // expect: QCR-D001
    public function domestic_rate_for_two_kilos()
    {
        $quote = (new Shipping())->quote('domestic', 2);
        $this->assertSame(699, $quote);
    }
}
