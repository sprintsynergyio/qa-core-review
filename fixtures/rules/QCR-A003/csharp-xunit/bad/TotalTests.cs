using FluentAssertions;
using NSubstitute;
using Xunit;

namespace Shop.Tests;

public class TotalTests
{
    [Fact]
    public void AddsTax()
    {
        var invoice = new Invoice(0.08m).Add(100m);
        invoice.Total.Should(); // expect: QCR-A003
    }
}
