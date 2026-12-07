using Xunit;

namespace Shop.Tests;

public class TaxTests
{
    [Fact]
    public void ChargesCaliforniaTax()
    {
        var tax = new TaxRules().TaxOn(100m, "CA");
        Assert.Equal(7.25m, tax);
    }

    [Fact] // expect: QCR-D001
    public void ChargesCaliforniaTax()
    {
        var tax = new TaxRules().TaxOn(200m, "CA");
        Assert.Equal(14.50m, tax);
    }
}
