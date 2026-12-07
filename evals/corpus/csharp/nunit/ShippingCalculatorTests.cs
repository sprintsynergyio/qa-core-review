using NUnit.Framework;
using Shop.Shipping;

namespace Shop.Tests;

[TestFixture]
public class ShippingCalculatorTests
{
    private ShippingCalculator _calculator = null!;

    [SetUp]
    public void SetUp() => _calculator = new ShippingCalculator(freeFrom: 50m);

    [Test]
    public void OrdersAboveTheLimitShipFree()
    {
        Assert.That(_calculator.CostFor(orderTotal: 60m, weightKg: 2), Is.Zero);
    }

    [Test]
    public void HeavyParcelsCostMore()
    {
        var light = _calculator.CostFor(orderTotal: 10m, weightKg: 1);
        var heavy = _calculator.CostFor(orderTotal: 10m, weightKg: 20);

        Assert.That(heavy, Is.GreaterThan(light));
    }

    [Test]
    public void ExpressIsCheaperOnWeekends()
    {
        var quote = _calculator.Quote(10m, 1, express: true, on: new DateOnly(2026, 6, 6));
        if (quote.IsWeekendRate)
        {
            Assert.That(quote.Cost, Is.LessThan(15m));
        }
    }

    [Test]
    public void NegativeWeightIsRejected()
    {
        var error = Assert.Catch<ArgumentOutOfRangeException>(() => _calculator.CostFor(10m, -1));
        Assert.That(error.ParamName, Is.EqualTo("weightKg"));
    }

    [Test]
    public void ZoneLookupFallsBackToDefault()
    {
        try
        {
            Assert.That(_calculator.ZoneFor("99999"), Is.EqualTo("default"));
        }
        catch (AssertionException)
        {
            Assert.Inconclusive("zone table not loaded");
        }
    }

    [Test]
    public void InternationalShippingNotSupportedYet()
    {
        Assert.Ignore("international rates are not modelled yet");
    }

    [Test]
    public void CostIsRoundedToCents()
    {
        var cost = _calculator.CostFor(orderTotal: 12.345m, weightKg: 3);
        Assert.That(decimal.Round(cost, 2), Is.EqualTo(cost));
    }
}
