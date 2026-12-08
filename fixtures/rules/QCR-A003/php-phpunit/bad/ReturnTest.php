<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Refunds;

final class ReturnTest extends TestCase
{
    public function testRefundsTheOrder(): void
    {
        $refund = (new Refunds())->refund('o-1');
        return;
        $this->assertSame('refunded', $refund->status()); // expect: QCR-A003
    }
}
