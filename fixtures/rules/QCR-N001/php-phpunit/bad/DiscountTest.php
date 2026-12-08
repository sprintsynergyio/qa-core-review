<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Discounts;
use Shop\InvalidCoupon;

final class DiscountTest extends TestCase // expect: QCR-N001
{
    public function testAppliesTenPercent(): void
    {
        $this->assertSame(90, (new Discounts())->apply(100, 'SAVE10'));
    }

    public function testAppliesTwentyPercent(): void
    {
        $this->assertSame(80, (new Discounts())->apply(100, 'SAVE20'));
    }
}
