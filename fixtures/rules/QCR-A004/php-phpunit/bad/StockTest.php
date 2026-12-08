<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Inventory;

final class StockTest extends TestCase
{
    public function testEveryItemIsInStock(): void
    {
        foreach ((new Inventory())->items() as $item) {
            $this->assertGreaterThan(0, $item->quantity()); // expect: QCR-A004
        }
    }
}
