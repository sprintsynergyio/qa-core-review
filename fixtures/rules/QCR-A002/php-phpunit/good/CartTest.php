<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Cart;

final class CartTest extends TestCase
{
    public function testAddsAnItem(): void
    {
        $cart = new Cart();
        $cart->add('sauce-labs-backpack', 1);
        $this->assertTrue($cart->has('sauce-labs-backpack'));
    }
}
