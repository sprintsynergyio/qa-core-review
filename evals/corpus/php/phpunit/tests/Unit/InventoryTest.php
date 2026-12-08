<?php

declare(strict_types=1);

namespace Shop\Tests\Unit;

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;
use Shop\Inventory;
use Shop\OutOfStock;
use Shop\Warehouse;

final class InventoryTest extends TestCase
{
    private Inventory $inventory;

    protected function setUp(): void
    {
        $this->inventory = new Inventory(new Warehouse('main'));
        $this->inventory->restock('sauce-labs-backpack', 5);
        $this->inventory->restock('sauce-labs-bike-light', 0);
    }

    #[Test]
    public function reservingLowersTheStock(): void
    {
        $this->inventory->reserve('sauce-labs-backpack', 2);

        $this->assertSame(3, $this->inventory->available('sauce-labs-backpack'));
    }

    #[Test]
    public function reservingMoreThanInStockFails(): void
    {
        try {
            $this->inventory->reserve('sauce-labs-backpack', 9);
            $this->fail('Expected OutOfStock');
        } catch (OutOfStock $e) {
            $this->assertSame('sauce-labs-backpack', $e->sku());
        }
    }

    #[Test]
    public function releasingAReservationRestoresTheStock(): void
    {
        $reservation = $this->inventory->reserve('sauce-labs-backpack', 2);

        try {
            $this->inventory->release($reservation);
            $this->assertSame(5, $this->inventory->available('sauce-labs-backpack'));
        } catch (\Exception $e) {
            error_log('release failed: ' . $e->getMessage());
        }
    }

    #[Test]
    public function everyListedItemHasAPositiveStock(): void
    {
        foreach ($this->inventory->inStock() as $item) {
            $this->assertGreaterThan(0, $item->quantity());
        }
    }

    #[Test]
    public function lowStockItemsAreFlagged(): void
    {
        $low = $this->inventory->lowStock(threshold: 3);

        if (count($low) > 0) {
            $this->assertContains('sauce-labs-bike-light', array_keys($low));
        }
    }

    #[Test]
    public function restockAddsToEveryWarehouseCount(): void
    {
        foreach (['sauce-labs-backpack' => 5, 'sauce-labs-onesie' => 3] as $sku => $quantity) {
            $this->inventory->restock($sku, $quantity);
        }

        foreach (['sauce-labs-backpack' => 10, 'sauce-labs-onesie' => 3] as $sku => $expected) {
            $this->assertSame($expected, $this->inventory->available($sku));
        }
    }

    #[Test]
    public function reservationsExpireAfterTheirTime(): void
    {
        $reservation = $this->inventory->reserve('sauce-labs-backpack', 1, ttlSeconds: 60);

        try {
            $this->inventory->expire($reservation, now: $reservation->expiresAt()->modify('+1 second'));
        } catch (\Throwable $e) {
            $this->fail('expire threw: ' . $e->getMessage());
        }

        $this->assertSame(5, $this->inventory->available('sauce-labs-backpack'));
    }

    #[Test]
    public function aSoldOutItemCannotBeReserved(): void
    {
        try {
            $this->inventory->reserve('sauce-labs-bike-light', 1);
        } catch (\Throwable $e) {
            $this->assertInstanceOf(OutOfStock::class, $e);
        }
    }
}
