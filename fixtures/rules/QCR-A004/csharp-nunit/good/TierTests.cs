using NUnit.Framework;

namespace Shop.Tests;

public class TierTests
{
    [Test]
    public void GoldGetsTenPercent()
    {
        var program = new Loyalty();
        Assert.That(program.TierOf("ada"), Is.EqualTo(Tier.Gold));
        Assert.That(program.DiscountFor("ada"), Is.EqualTo(0.10m));
    }
}
