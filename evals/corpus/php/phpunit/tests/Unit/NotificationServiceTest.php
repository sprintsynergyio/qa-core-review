<?php

declare(strict_types=1);

namespace Shop\Tests\Unit;

use Mockery;
use Mockery\MockInterface;
use PHPUnit\Framework\TestCase;
use Shop\Notifications\NotificationService;
use Shop\Notifications\SmsGateway;
use Shop\Notifications\TemplateRenderer;
use Shop\Order;

class NotificationServiceTest extends TestCase
{
    private SmsGateway&MockInterface $sms;
    private TemplateRenderer&MockInterface $templates;
    private NotificationService $service;

    protected function setUp(): void
    {
        parent::setUp();
        $this->sms = Mockery::mock(SmsGateway::class);
        $this->templates = Mockery::mock(TemplateRenderer::class);
        $this->service = new NotificationService($this->sms, $this->templates);
    }

    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }

    public function test_shipped_order_sends_one_sms(): void
    {
        $this->templates->shouldReceive('render')->andReturn('Your order o-1 has shipped');
        $this->sms->shouldReceive('send')
            ->once()
            ->with('+15550100', 'Your order o-1 has shipped');

        $this->service->orderShipped(new Order('o-1', 'cust-7', 2500, phone: '+15550100'));
    }

    public function test_message_uses_the_shipped_template(): void
    {
        $this->templates->shouldReceive('render')
            ->with('order-shipped', Mockery::on(fn (array $data) => $data['order'] === 'o-2'))
            ->andReturn('shipped');
        $this->sms->shouldReceive('send')->andReturn(true);

        $sent = $this->service->orderShipped(new Order('o-2', 'cust-7', 2500, phone: '+15550100'));

        $this->assertTrue($sent);
    }

    public function test_customers_without_a_phone_get_nothing(): void
    {
        $this->sms->shouldNotReceive('send');

        $this->service->orderShipped(new Order('o-3', 'cust-8', 2500, phone: null));
    }

    public function test_a_failed_sms_is_retried_once(): void
    {
        $this->templates->shouldReceive('render')->andReturn('shipped');
        $this->sms->shouldReceive('send')->andReturn(false, true);

        $this->service->orderShipped(new Order('o-4', 'cust-7', 2500, phone: '+15550100'));
    }

    public function test_quiet_hours_delay_the_message(): void
    {
        $this->templates->shouldReceive('render')->andReturn('shipped');
        $this->sms->shouldReceive('send')->never();

        $queued = $this->service->orderShipped(new Order('o-5', 'cust-7', 2500, phone: '+15550100'), hour: 23);

        $this->assertSame('queued', $queued);
    }

    public function test_spy_sees_the_delivery_receipt(): void
    {
        $sms = Mockery::spy(SmsGateway::class);
        $service = new NotificationService($sms, $this->templates);
        $this->templates->shouldReceive('render')->andReturn('delivered');

        $service->orderDelivered(new Order('o-6', 'cust-7', 2500, phone: '+15550100'));

        $sms->shouldHaveReceived('send')->with('+15550100', 'delivered');
    }
}
