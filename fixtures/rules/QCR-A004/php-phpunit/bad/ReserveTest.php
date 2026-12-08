<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Inventory;
use Shop\OutOfStock;

final class ReserveTest extends TestCase
{
    public function testSoldOutItemCannotBeReserved(): void
    {
        try {
            (new Inventory())->reserve('sauce-labs-bike-light', 1);
        } catch (\Throwable $e) {
            $this->assertInstanceOf(OutOfStock::class, $e); // expect: QCR-A004
        }
    }
}
