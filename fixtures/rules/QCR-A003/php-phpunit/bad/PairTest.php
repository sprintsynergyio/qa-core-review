<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Cart;

final class PairTest extends TestCase
{
    public function testTotalIsFortyTwo(): void
    {
        $cart = Cart::withTotal(42);
        $this->assertTrue([$cart->total(), 42]); // expect: QCR-A003
    }
}
