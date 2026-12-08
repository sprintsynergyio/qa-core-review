<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Cart;

final class TotalTest extends TestCase
{
    public function testTotalOfTwoItems(): void
    {
        $cart = new Cart();
        $cart->add('sauce-labs-onesie', 2);
        self::assertSame(1598, $cart->total());
    }
}
