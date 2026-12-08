<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Cart;
use Shop\TaxTable;

final class CartTest extends TestCase
{
    public function testReturnsTheTotal(): void
    {
        $taxes = $this->createMock(TaxTable::class);
        $taxes->method('rateFor')->willReturn(0);
        $cart = new Cart($taxes);
        $cart->add('sauce-labs-backpack', 1);
        $this->assertSame(2999, $cart->total());
    }
}
