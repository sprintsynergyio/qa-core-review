<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Coupon;

final class CouponTest extends TestCase
{
    /** @test */ // expect: QCR-A001
    public function it_parses_a_code()
    {
        $coupon = Coupon::fromCode('SAVE10');
        $coupon->describe();
    }
}
