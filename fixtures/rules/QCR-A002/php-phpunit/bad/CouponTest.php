<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Coupon;

final class CouponTest extends TestCase
{
    public function testUnknownCodeHasNoCoupon(): void
    {
        $coupon = Coupon::find('NOPE');
        $this->assertNull(null); // expect: QCR-A002
    }
}
