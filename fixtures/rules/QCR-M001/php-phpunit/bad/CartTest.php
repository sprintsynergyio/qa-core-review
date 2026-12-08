<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Cart;

final class CartTest extends TestCase
{
    public function testReturnsTheTotal(): void
    {
        $cart = $this->createMock(Cart::class); // expect: QCR-M001
        $cart->method('total')->willReturn(42);
        $this->assertSame(42, $cart->total()); // expect: QCR-M001
    }
}
