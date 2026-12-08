using FluentAssertions;
using NSubstitute;
using Xunit;

namespace Shop.Tests;

public class PayTests
{
    [Fact]
    public void CancelledOrderCannotBePaid()
    {
        var service = new OrderService();
        Assert.ThrowsAsync<InvalidOperationException>(() => service.PayAsync("cancelled")); // expect: QCR-A003
    }
}
