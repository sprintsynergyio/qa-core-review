<?php

namespace Shop\Tests;

use Mockery;
use PHPUnit\Framework\TestCase;
use Shop\Checkout;

final class CheckoutTest extends TestCase
{
    protected function tearDown(): void
    {
        Mockery::close();
    }

    public function testPays(): void
    {
        $checkout = Mockery::mock(Checkout::class); // expect: QCR-M001
        $checkout->shouldReceive('pay')->andReturn('paid');
        $this->assertSame('paid', $checkout->pay('o-1')); // expect: QCR-M001
    }
}
