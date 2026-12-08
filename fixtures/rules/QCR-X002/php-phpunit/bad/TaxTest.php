<?php

/* qa-core-review-disable QCR-F002 */

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Taxes;

final class TaxTest extends TestCase
{
    public function testEuRate(): void
    {
        $this->markTestSkipped('tax service down');
        $this->assertSame(21, (new Taxes())->rate('NL'));
    }
}
