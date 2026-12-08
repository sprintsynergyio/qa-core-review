<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Cart;

final class CartTest extends TestCase
{
    public function testAddsAnItem(): void // expect: QCR-A001
    {
        $cart = new Cart();
        $cart->add('sauce-labs-backpack', 1);
    }
}
