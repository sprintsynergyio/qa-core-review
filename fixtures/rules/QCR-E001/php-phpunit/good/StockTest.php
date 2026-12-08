<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Inventory;
use Shop\OutOfStock;

final class StockTest extends TestCase
{
    public function testReservingTooMuchFails(): void
    {
        $inventory = new Inventory();
        try {
            $inventory->reserve('sauce-labs-backpack', 99);
            $this->fail('Expected OutOfStock');
        } catch (OutOfStock $e) {
            $this->assertSame('sauce-labs-backpack', $e->sku());
        }
    }
}
