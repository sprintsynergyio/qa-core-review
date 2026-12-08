<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Inventory;

final class ReserveTest extends TestCase
{
    public function testSoldOutItemCannotBeReserved(): void
    {
        foreach (['sauce-labs-bike-light', 'sauce-labs-onesie'] as $sku) {
            $this->assertFalse((new Inventory())->canReserve($sku, 99));
        }
    }
}
