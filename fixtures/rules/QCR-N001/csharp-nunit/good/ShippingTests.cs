using NUnit.Framework;

namespace Shop.Tests;

[TestFixture]
public class ShippingTests
{
    [TestCase(60, 0)]
    [TestCase(10, 5)]
    public void Costs(decimal total, decimal cost) => Assert.That(new Shipping().CostFor(total), Is.EqualTo(cost));

    [Test]
    public void NegativeWeightIsRejected() => Assert.Throws<ArgumentOutOfRangeException>(() => new Shipping().CostFor(10m, -1));
}
