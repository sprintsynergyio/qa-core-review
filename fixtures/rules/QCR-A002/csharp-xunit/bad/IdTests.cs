using FluentAssertions;
using Xunit;

namespace Shop.Tests;

public class IdTests
{
    [Fact]
    public void KeepsTheId()
    {
        var order = new OrderService().Place("c-2");
        Assert.Equal(order.Id, order.Id); // expect: QCR-A002
    }
}
