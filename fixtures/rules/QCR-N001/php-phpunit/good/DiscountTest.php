<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Discounts;
use Shop\InvalidCoupon;

final class DiscountTest extends TestCase
{
    public function testAppliesTenPercent(): void
    {
        $this->assertSame(90, (new Discounts())->apply(100, 'SAVE10'));
    }

    public function testAppliesTwentyPercent(): void
    {
        $this->assertSame(80, (new Discounts())->apply(100, 'SAVE20'));
    }

    public function testRejectsAnUnknownCode(): void
    {
        $this->expectException(InvalidCoupon::class);
        (new Discounts())->apply(100, 'NOPE');
    }
}
