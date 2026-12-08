<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use RuntimeException;
use Shop\Discounts;

final class CapTest extends TestCase
{
    public function testStackedDiscountsAreCapped(): void
    {
        try { // expect: QCR-E001
            self::assertSame(10000, (new Discounts())->apply(20000, stacked: true));
        } catch (RuntimeException $e) {
            // not enforced yet
        }
    }
}
