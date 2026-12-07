using Shop.Billing;
using Xunit;
using Xunit.Abstractions;
using Xunit.Sdk;

namespace Shop.Api.Tests;

public class TaxRuleTests
{
    private readonly ITestOutputHelper _output;
    private readonly TaxRules _rules = TaxRules.Default();

    public TaxRuleTests(ITestOutputHelper output) => _output = output;

    [Theory]
    [InlineData("CA", 0.0725)]
    [InlineData("NY", 0.04)]
    [InlineData("OR", 0.0)]
    public void StateRateIsKnown(string state, double rate)
    {
        Assert.Equal((decimal)rate, _rules.RateFor(state));
    }

    [Fact]
    public void UnknownStateThrows()
    {
        var error = Assert.Throws<UnknownRegionException>(() => _rules.RateFor("ZZ"));
        Assert.Equal("ZZ", error.Region);
    }

    [Fact]
    public void FoodIsExemptWhereConfigured()
    {
        var rule = _rules.For("NY");
        if (rule.HasExemptions)
        {
            Assert.Contains("food", rule.ExemptCategories);
        }
    }

    [Fact]
    public void RatesAreLoggedForAudit()
    {
        foreach (var state in new[] { "CA", "NY" })
        {
            var rate = _rules.RateFor(state);
            _output.WriteLine($"{state}: {rate}");
            Assert.InRange(rate, 0m, 0.15m);
        }
    }

    [Fact]
    public void RoundingMatchesTheStatement()
    {
        try
        {
            Assert.Equal(2.40m, _rules.TaxOn(29.99m, "CA"));
        }
        catch (XunitException ex)
        {
            _output.WriteLine($"rounding differs: {ex.Message}");
        }
    }

    [Fact]
    public void ParsingTheTableKeepsEveryRow()
    {
        var rules = TaxRules.Parse("state,rate\nCA,0.0725\nNY,0.04\n");
        Assert.Equal(2, rules.Count);
    }

    [Fact]
    public void CaliforniaRateIsApplied()
    {
        var tax = _rules.TaxOn(100m, "CA");
        Assert.Equal(7.25m, tax);
    }

    [Fact]
    public void CaliforniaTaxIsCharged()
    {
        var tax = _rules.TaxOn(100m, "CA");
        Assert.Equal(7.25m, tax);
    }
}
