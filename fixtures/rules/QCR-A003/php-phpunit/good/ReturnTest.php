<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\Refunds;

final class ReturnTest extends TestCase
{
    public function testRefundsTheOrder(): void
    {
        $refund = (new Refunds())->refund('o-1');
        $this->assertSame('refunded', $refund->status());
    }
}
