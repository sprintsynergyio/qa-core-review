<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Coupon;

final class CouponTest extends TestCase
{
    /** @test */
    public function it_parses_a_code()
    {
        $coupon = Coupon::fromCode('SAVE10');
        $this->checkPercent($coupon, 10);
    }

    private function checkPercent(Coupon $coupon, int $percent): void
    {
        $this->assertSame($percent, $coupon->percent());
    }
}
