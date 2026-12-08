<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Discounts;

final class CapTest extends TestCase
{
    public function testStackedDiscountsAreCapped(): void
    {
        try {
            self::assertSame(10000, (new Discounts())->apply(20000, stacked: true));
        } catch (Exception $e) {
            // `Exception` here is Shop\Tests\Exception: this catch does not catch PHPUnit's failures.
        }
    }
}
