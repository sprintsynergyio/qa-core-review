<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\RateCache;
use Shop\FakeClock;

final class CacheTest extends TestCase
{
    public function testEntriesExpire(): void
    {
        $clock = new FakeClock();
        $cache = new RateCache(ttlSeconds: 1, clock: $clock);
        $cache->put('eu', 1299);
        sleep(2); // expect: QCR-W001
        $this->assertNull($cache->get('eu'));
    }
}
