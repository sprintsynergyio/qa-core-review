using FluentAssertions;
using NSubstitute;
using Xunit;

namespace Shop.Tests;

public class PayTests
{
    [Fact]
    public async Task CancelledOrderCannotBePaid()
    {
        var service = new OrderService();
        await Assert.ThrowsAsync<InvalidOperationException>(() => service.PayAsync("cancelled"));
    }
}
