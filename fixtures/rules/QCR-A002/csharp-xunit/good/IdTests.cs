using FluentAssertions;
using Xunit;

namespace Shop.Tests;

public class IdTests
{
    [Fact]
    public void KeepsTheId()
    {
        var order = new OrderService().Place("c-2");
        Assert.Equal("o-1", order.Id);
    }
}
