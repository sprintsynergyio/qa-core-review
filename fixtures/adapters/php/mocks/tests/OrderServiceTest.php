<?php

namespace Shop\Tests;

use Mockery;
use Mockery as m;
use Mockery\LegacyMockInterface;
use Mockery\MockInterface;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\MockObject\Stub;
use PHPUnit\Framework\TestCase;
use Prophecy\Prophecy\ObjectProphecy;
use Prophecy\PhpUnit\ProphecyTrait;
use Shop\Clock;
use Shop\Mailer;
use Shop\OrderRepository;
use Shop\OrderService;
use Shop\OrderServiceContract;
use Shop\OrderServiceInterface;

class OrderServiceTest extends TestCase
{
    use ProphecyTrait;

    private OrderRepository&MockObject $orders;
    private Clock&Stub $clock;
    private Mailer&MockInterface $mailer;
    private Mailer&LegacyMockInterface $legacyMailer;
    private ObjectProphecy $prophecy;

    protected function setUp(): void
    {
        $this->orders = $this->createMock(OrderRepository::class);
        $this->clock = $this->createStub(Clock::class);
        $this->mailer = Mockery::mock(Mailer::class);
        $this->legacyMailer = m::spy(Mailer::class);
        $this->prophecy = $this->prophesize(OrderRepository::class);
    }

    protected function tearDown(): void
    {
        Mockery::close();
    }

    public function testPhpunitMocks(): void
    {
        $this->orders->expects($this->once())->method('save');
        $this->orders->expects($this->exactly(2))->method('find')->willReturn(null);
        $this->orders->expects($this->atLeastOnce())->method('count')->willReturnMap([[1, 2]]);
        $this->orders->expects($this->atLeast(1))->method('all')->willReturnCallback(fn () => []);
        $this->orders->expects($this->atMost(3))->method('first')->willReturnSelf();
        $this->orders->expects($this->never())->method('delete');
        $this->orders->expects($this->any())->method('last')->willReturnArgument(0);
        $this->clock->method('now')->willReturnOnConsecutiveCalls('10:00', '10:01');
        $service = new OrderService($this->orders, $this->clock, $this->mailer);
        $this->assertSame('placed', $service->place('o-1')->status());
    }

    public function testSubjectIsMocked(): void
    {
        $service = $this->createMock(OrderService::class);
        $service->method('total')->willReturn(42);
        $this->assertSame(42, $service->total('o-1'));
    }

    public function testOtherFactories(): void
    {
        $partial = $this->createPartialMock(OrderService::class, ['total']);
        $abstract = $this->getMockForAbstractClass(OrderServiceContract::class);
        $proxy = $this->createTestProxy(OrderService::class, [$this->orders]);
        $configured = $this->createConfiguredMock(OrderServiceInterface::class, ['total' => 1]);
        $built = $this->getMockBuilder(OrderService::class)->onlyMethods(['total'])->getMock();
        $plain = $this->getMockBuilder(Clock::class)->disableOriginalConstructor()->getMock();
        $laravel = $this->mock(Mailer::class);
        $partialLaravel = $this->partialMock(Mailer::class);
        $spy = $this->spy(Mailer::class);
        $named = Mockery::namedMock('FakeClock', Clock::class);
        $real = Mockery::mock(OrderService::class)->makePartial();
        $through = Mockery::mock(Mailer::class)->passthru();
        $this->assertNotNull([$partial, $abstract, $proxy, $configured, $built, $plain, $laravel, $partialLaravel, $spy, $named, $real, $through]);
    }

    public function testMockery(): void
    {
        $this->mailer->shouldReceive('send')->once()->with('ada@example.test');
        $this->mailer->shouldReceive('queue')->twice();
        $this->mailer->shouldReceive('retry')->times(3);
        $this->mailer->shouldReceive('log')->atLeast()->once();
        $this->mailer->shouldReceive('trace')->atMost()->times(2);
        $this->mailer->shouldReceive('flush')->between(1, 2);
        $this->mailer->shouldReceive('bounce')->never();
        $this->mailer->shouldNotReceive('spam');
        $this->mailer->shouldReceive('render')->andReturn('<p>Hi</p>');
        $this->mailer->shouldReceive('subject')->andReturns('Hi');
        $this->mailer->allows('footer')->andReturnUsing(fn () => 'Bye');
        $this->mailer->shouldReceive('lines')->andReturnValues(['a', 'b']);
        $this->mailer->expects('connect');
        $this->mailer->expects()->disconnect();
        $this->legacyMailer->shouldHaveReceived('send');
        $this->legacyMailer->shouldNotHaveReceived('queue');
        $this->legacyMailer->shouldHaveBeenCalled();
        (new OrderService($this->orders, $this->clock, $this->mailer))->notify('o-1');
    }

    public function testProphecy(): void
    {
        $this->prophecy->find('o-1')->willReturn(null);
        $this->prophecy->save('o-1')->shouldBeCalled();
        $this->prophecy->save('o-2')->shouldBeCalledOnce();
        $this->prophecy->save('o-3')->shouldBeCalledTimes(2);
        $this->prophecy->delete('o-1')->shouldNotBeCalled();
        $this->prophecy->count()->shouldHaveBeenCalled();
        $this->prophecy->clear()->shouldNotHaveBeenCalled();
        (new OrderService($this->prophecy->reveal(), $this->clock, $this->mailer))->place('o-1');
    }

    public function testOnlyMockChecks(): void
    {
        $this->orders->method('find')->willReturn(null);
        $this->orders->expects($this->once())->method('save');
        (new OrderService($this->orders, $this->clock, $this->mailer))->place('o-9');
    }
}
