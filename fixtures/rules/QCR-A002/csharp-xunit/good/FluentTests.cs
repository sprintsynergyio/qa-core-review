using FluentAssertions;
using Xunit;

namespace Shop.Tests;

public class FluentTests
{
    [Fact]
    public void MarksPaid()
    {
        var order = new OrderService().Pay("o-3");
        order.IsPaid.Should().BeTrue();
    }
}
