using Microsoft.VisualStudio.TestTools.UnitTesting;
using Shop.Config;

namespace Shop.Tests;

[TestClass]
public class FeatureFlagTests
{
    [TestCleanup]
    public void ResetFlags()
    {
        Environment.SetEnvironmentVariable("SHOP_NEW_CHECKOUT", null);
    }

    [TestMethod]
    public void FlagIsReadFromTheEnvironment()
    {
        Environment.SetEnvironmentVariable("SHOP_NEW_CHECKOUT", "true");

        Assert.IsTrue(FeatureFlags.Load().NewCheckout);
    }

    [TestMethod]
    public void MissingFlagIsOff()
    {
        Assert.IsFalse(FeatureFlags.Load().NewCheckout);
    }

    [TestMethod]
    public void BetaPricingCanBeSwitchedOn()
    {
        Environment.SetEnvironmentVariable("SHOP_BETA_PRICING", "1");

        Assert.IsTrue(FeatureFlags.Load().BetaPricing);
    }

    [DataTestMethod]
    [DataRow("true", true)]
    [DataRow("TRUE", true)]
    [DataRow("0", false)]
    [DataRow("yes", false)]
    public void ParsesFlagValues(string raw, bool expected)
    {
        Assert.AreEqual(expected, FeatureFlags.Parse(raw));
    }

    [TestMethod]
    public void RemoteFlagsOverrideLocalOnes()
    {
        Assert.Inconclusive("needs the flag service, which has no test double yet");
    }

    [TestMethod]
    public void UnknownFlagNameThrows()
    {
        Assert.ThrowsException<KeyNotFoundException>(() => FeatureFlags.Load().Get("SHOP_DOES_NOT_EXIST"));
    }
}
