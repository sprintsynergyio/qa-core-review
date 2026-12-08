using NSubstitute;
using Xunit;

namespace Shop.Tests;

public class OrderTests
{
    [Fact]
    public async Task PlacesAnOrder()
    {
        var service = new OrderService();
        var order = await service.PlaceAsync("c-1");
        Assert.Equal("NEW", order.Status);
    }
}
