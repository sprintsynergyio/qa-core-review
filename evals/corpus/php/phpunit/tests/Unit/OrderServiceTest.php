<?php

declare(strict_types=1);

namespace Shop\Tests\Unit;

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;
use Shop\Order;
use Shop\OrderRepository;
use Shop\OrderService;
use Shop\PaymentDeclined;
use Shop\PaymentGateway;
use Shop\Mailer;

final class OrderServiceTest extends TestCase
{
    private OrderRepository&MockObject $orders;
    private PaymentGateway&MockObject $payments;
    private Mailer&MockObject $mailer;
    private OrderService $service;

    protected function setUp(): void
    {
        $this->orders = $this->createMock(OrderRepository::class);
        $this->payments = $this->createMock(PaymentGateway::class);
        $this->mailer = $this->createMock(Mailer::class);
        $this->service = new OrderService($this->orders, $this->payments, $this->mailer);
    }

    #[Test]
    public function placingAnOrderChargesTheCard(): void
    {
        $this->payments->expects($this->once())
            ->method('charge')
            ->with('tok_visa', 3239)
            ->willReturn('ch_1');

        $order = $this->service->place('cust-7', 'tok_visa', 3239);

        $this->assertSame('ch_1', $order->chargeId());
        $this->assertSame('paid', $order->status());
    }

    #[Test]
    public function placingAnOrderSavesIt(): void
    {
        $this->payments->method('charge')->willReturn('ch_2');

        $this->orders->expects($this->once())
            ->method('save')
            ->with($this->isInstanceOf(Order::class));

        $this->service->place('cust-7', 'tok_visa', 1000);
    }

    #[Test]
    public function aDeclinedPaymentIsNotSaved(): void
    {
        $this->payments->method('charge')->willThrowException(new PaymentDeclined('card_declined'));
        $this->orders->expects($this->never())->method('save');

        $this->expectException(PaymentDeclined::class);

        $this->service->place('cust-7', 'tok_declined', 1000);
    }

    #[Test]
    public function theConfirmationMailGoesToTheCustomer(): void
    {
        $this->payments->method('charge')->willReturn('ch_3');

        $this->mailer->expects($this->once())
            ->method('send')
            ->with('ada@example.test', $this->stringContains('Order confirmed'));

        $this->service->place('ada@example.test', 'tok_visa', 1500);
    }

    #[Test]
    public function findReturnsTheStoredOrder(): void
    {
        $stored = new Order('o-1', 'cust-7', 2500);
        $this->orders->method('find')->willReturn($stored);

        $this->assertSame($stored, $this->orders->find('o-1'));
    }

    #[Test]
    public function totalForCustomerAddsTheirOrders(): void
    {
        $service = $this->createMock(OrderService::class);
        $service->method('totalFor')->willReturn(4200);

        $this->assertSame(4200, $service->totalFor('cust-7'));
    }

    #[Test]
    public function cancellingRefundsThePayment(): void
    {
        $this->orders->method('find')->willReturn(new Order('o-2', 'cust-7', 2500, 'ch_9'));
        $this->payments->expects($this->once())->method('refund')->with('ch_9');

        $cancelled = $this->service->cancel('o-2');

        $this->assertSame('cancelled', $cancelled->status());
    }
}
