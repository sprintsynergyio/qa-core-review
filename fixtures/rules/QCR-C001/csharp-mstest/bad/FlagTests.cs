using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class FlagTests
{
    [TestMethod]
    public void BetaPricingCanBeSwitchedOn()
    {
        Environment.SetEnvironmentVariable("SHOP_BETA_PRICING", "1"); // expect: QCR-C001
        Assert.IsTrue(Flags.Load().BetaPricing);
    }
}
