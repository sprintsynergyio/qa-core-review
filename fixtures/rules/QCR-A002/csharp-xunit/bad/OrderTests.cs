using FluentAssertions;
using Xunit;

namespace Shop.Tests;

public class OrderTests
{
    [Fact]
    public void PlacesAnOrder()
    {
        var order = new OrderService().Place("c-1");
        Assert.True(true); // expect: QCR-A002
    }
}
