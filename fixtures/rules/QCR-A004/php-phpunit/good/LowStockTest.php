<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Inventory;

final class LowStockTest extends TestCase
{
    public function testLowStockIsFlagged(): void
    {
        $low = (new Inventory())->lowStock(3);
        if (!in_array('sauce-labs-bike-light', $low, true)) {
            $this->fail('The bike light should be low on stock');
        }
    }
}
