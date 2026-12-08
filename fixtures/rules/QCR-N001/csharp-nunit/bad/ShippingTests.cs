using NUnit.Framework;

namespace Shop.Tests;

[TestFixture] // expect: QCR-N001
public class ShippingTests
{
    [TestCase(60, 0)]
    [TestCase(10, 5)]
    public void Costs(decimal total, decimal cost) => Assert.That(new Shipping().CostFor(total), Is.EqualTo(cost));

    [Test]
    public void HeavyParcelsCostMore() => Assert.That(new Shipping().CostFor(10m, 20), Is.GreaterThan(new Shipping().CostFor(10m, 1)));
}
