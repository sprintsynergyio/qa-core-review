using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class FlagTests
{
    [TestCleanup]
    public void Reset() => Environment.SetEnvironmentVariable("SHOP_BETA_PRICING", null);

    [TestMethod]
    public void BetaPricingCanBeSwitchedOn()
    {
        Environment.SetEnvironmentVariable("SHOP_BETA_PRICING", "true");
        Assert.IsTrue(Flags.Load().BetaPricing);
    }
}
