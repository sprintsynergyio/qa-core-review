<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Shipping;

final class ShippingTest extends TestCase
{
    public function testDomesticQuote(): void
    {
        $this->assertSame(699, (new Shipping())->quote('domestic', 2));
    }

    public function testEuQuote(): void
    {
        $this->assertSame(1549, (new Shipping())->quote('eu', 1));
    }

    public function testUnknownZoneIsRejected(): void
    {
        $this->expectException(\DomainException::class);
        (new Shipping())->quote('moon', 1);
    }
}
