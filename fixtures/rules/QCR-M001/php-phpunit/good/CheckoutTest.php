<?php

namespace Shop\Tests;

use Mockery;
use PHPUnit\Framework\TestCase;
use Shop\Checkout;
use Shop\PaymentGateway;

final class CheckoutTest extends TestCase
{
    protected function tearDown(): void
    {
        Mockery::close();
    }

    public function testPays(): void
    {
        $gateway = Mockery::mock(PaymentGateway::class);
        $gateway->shouldReceive('charge')->once()->andReturn('ch_1');
        $order = (new Checkout($gateway))->pay('o-1');
        $this->assertSame('paid', $order->status());
    }
}
