<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Inventory;

final class StockTest extends TestCase
{
    public function testEveryItemIsInStock(): void
    {
        $items = (new Inventory())->items();
        $this->assertNotEmpty($items);
        foreach ($items as $item) {
            $this->assertGreaterThan(0, $item->quantity());
        }
    }
}
