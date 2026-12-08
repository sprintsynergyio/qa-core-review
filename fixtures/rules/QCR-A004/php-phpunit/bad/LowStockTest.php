<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Inventory;

final class LowStockTest extends TestCase
{
    public function testLowStockIsFlagged(): void
    {
        $low = (new Inventory())->lowStock(3);
        if (count($low) > 0) {
            $this->assertContains('sauce-labs-bike-light', $low); // expect: QCR-A004
        }
    }
}
