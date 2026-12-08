using NSubstitute;
using Xunit;

namespace Shop.Tests;

public class OrderTests
{
    [Fact] // expect: QCR-A001
    public async Task PlacesAnOrder()
    {
        var service = new OrderService();
        await service.PlaceAsync("c-1");
    }
}
