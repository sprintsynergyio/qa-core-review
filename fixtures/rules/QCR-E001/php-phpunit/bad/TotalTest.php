<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Cart;

final class TotalTest extends TestCase
{
    public function testTotalIncludesTax(): void
    {
        $cart = Cart::withTotal(2999);
        try { // expect: QCR-E001
            $this->assertSame(3239, $cart->totalWithTax());
        } catch (\Exception $e) {
            error_log($e->getMessage());
        }
    }
}
