using Xunit;

namespace Shop.Tests;

public class TaxTests
{
    [Fact]
    public void ChargesCaliforniaTax()
    {
        var tax = new TaxRules().TaxOn(10m, "CA");
        Assert.Equal(0.73m, tax);
    }

    [Fact]
    public void ChargesNoTaxInOregon()
    {
        var tax = new TaxRules().TaxOn(100m, "OR");
        Assert.Equal(0m, tax);
    }
}
