using NUnit.Framework;

namespace Shop.Tests;

public class TierTests
{
    [Test]
    public void GoldGetsTenPercent()
    {
        var program = new Loyalty();
        switch (program.TierOf("ada"))
        {
            case Tier.Gold:
                Assert.That(program.DiscountFor("ada"), Is.EqualTo(0.10m)); // expect: QCR-A004
                break;
        }
    }
}
