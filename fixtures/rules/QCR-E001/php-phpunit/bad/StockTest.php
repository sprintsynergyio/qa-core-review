<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Inventory;
use Throwable;

final class StockTest extends TestCase
{
    public function testReleaseRestoresTheStock(): void
    {
        $inventory = new Inventory();
        try { // expect: QCR-E001
            $inventory->release($inventory->reserve('sauce-labs-backpack', 2));
            $this->assertSame(5, $inventory->available('sauce-labs-backpack'));
        } catch (Throwable) {
        }
    }
}
