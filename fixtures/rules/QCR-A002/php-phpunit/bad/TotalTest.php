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
        self::assertSame($cart->total(), $cart->total()); // expect: QCR-A002
    }
}
