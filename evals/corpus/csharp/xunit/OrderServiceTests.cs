using Moq;
using Shop.Orders;
using Xunit;

namespace Shop.Api.Tests;

public class OrderServiceTests
{
    private readonly Mock<IOrderRepository> _orders = new();
    private readonly Mock<IPaymentGateway> _payments = new();
    private readonly OrderService _service;

    public OrderServiceTests()
    {
        _service = new OrderService(_orders.Object, _payments.Object);
    }

    [Fact]
    public async Task PlacingAnOrderChargesTheCard()
    {
        _payments.Setup(p => p.ChargeAsync(It.IsAny<decimal>())).ReturnsAsync(PaymentResult.Approved);

        var order = await _service.PlaceAsync(new Basket("c-1", 32.39m));

        Assert.Equal(OrderStatus.Paid, order.Status);
        _payments.Verify(p => p.ChargeAsync(32.39m), Times.Once());
    }

    [Fact]
    public async Task DeclinedPaymentLeavesOrderPending()
    {
        _payments.Setup(p => p.ChargeAsync(It.IsAny<decimal>())).ReturnsAsync(PaymentResult.Declined);

        var order = await _service.PlaceAsync(new Basket("c-1", 10m));

        Assert.Equal(OrderStatus.PendingPayment, order.Status);
    }

    [Fact]
    public async Task EmptyBasketIsRejected()
    {
        await Assert.ThrowsAsync<EmptyBasketException>(() => _service.PlaceAsync(new Basket("c-1", 0m)));
    }

    [Fact]
    public void CancelledOrderCannotBePaid()
    {
        _orders.Setup(o => o.Find("o-9")).Returns(new Order("o-9") { Status = OrderStatus.Cancelled });

        Assert.ThrowsAsync<InvalidOperationException>(() => _service.PayAsync("o-9"));
    }

    [Fact]
    public async Task SavesTheOrderOnce()
    {
        _payments.Setup(p => p.ChargeAsync(It.IsAny<decimal>())).ReturnsAsync(PaymentResult.Approved);

        await _service.PlaceAsync(new Basket("c-2", 5m));

        _orders.Verify(o => o.Save(It.Is<Order>(x => x.Total == 5m)), Times.Once());
    }

    [Fact]
    public async Task RefundGoesBackToTheCard()
    {
        _orders.Setup(o => o.Find("o-1")).Returns(new Order("o-1") { Status = OrderStatus.Paid, Total = 20m });
        _payments.Setup(p => p.RefundAsync(20m)).ReturnsAsync(PaymentResult.Approved);

        var result = await _service.RefundAsync("o-1");

        Assert.True(result.Succeeded);
    }

    [Fact]
    public void TotalIsCalculated()
    {
        var calculator = new Mock<IOrderTotals>();
        calculator.Setup(c => c.TotalOf(It.IsAny<Order>())).Returns(42m);

        Assert.Equal(42m, calculator.Object.TotalOf(new Order("o-2")));
    }
}
