<?php

declare(strict_types=1);

namespace Shop\Tests\Unit;

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;
use Shop\Shipping\FixedClock;
use Shop\Shipping\RateCache;
use Shop\Shipping\RateTable;
use Shop\Shipping\ShippingCalculator;
use Shop\Shipping\UnknownZone;

final class ShippingCalculatorTest extends TestCase
{
    private ShippingCalculator $calculator;

    protected function setUp(): void
    {
        $this->calculator = new ShippingCalculator(RateTable::fromArray([
            'domestic' => ['base' => 499, 'perKg' => 100],
            'eu' => ['base' => 1299, 'perKg' => 250],
        ]));
    }

    #[Test]
    public function domesticRateIsBasePlusWeight(): void
    {
        $this->assertSame(699, $this->calculator->quote('domestic', weightKg: 2));
    }

    #[Test]
    public function euRateIsHigher(): void
    {
        $this->assertGreaterThan(
            $this->calculator->quote('domestic', weightKg: 1),
            $this->calculator->quote('eu', weightKg: 1),
        );
    }

    #[Test]
    public function freeShippingAboveTheThreshold(): void
    {
        $this->assertSame(0, $this->calculator->quote('domestic', weightKg: 1, orderCents: 10000));
    }

    #[Test]
    public function anUnknownZoneIsRejected(): void
    {
        $this->expectException(UnknownZone::class);

        $this->calculator->quote('moon', weightKg: 1);
    }

    #[Test]
    public function cachedRatesExpire(): void
    {
        $cache = new RateCache(ttlSeconds: 1);
        $cache->put('domestic', 499);

        sleep(2);

        $this->assertNull($cache->get('domestic'));
    }

    #[Test]
    public function cachedRatesExpireWithAClock(): void
    {
        $clock = new FixedClock('2026-12-01 10:00:00');
        $cache = new RateCache(ttlSeconds: 60, clock: $clock);
        $cache->put('domestic', 499);

        $clock->advance(seconds: 61);

        $this->assertNull($cache->get('domestic'));
    }

    #[Test]
    public function quotesAreRecomputedAfterTheTableChanges(): void
    {
        $first = $this->calculator->quote('eu', weightKg: 1);
        $this->calculator->reload(RateTable::fromArray(['eu' => ['base' => 999, 'perKg' => 250]]));
        usleep(250000);

        $this->assertNotSame($first, $this->calculator->quote('eu', weightKg: 1));
    }
}
