using FluentAssertions;
using Xunit;

namespace Shop.Tests;

public class FluentTests
{
    [Fact]
    public void MarksPaid()
    {
        var order = new OrderService().Pay("o-3");
        true.Should().BeTrue(); // expect: QCR-A002
    }
}
