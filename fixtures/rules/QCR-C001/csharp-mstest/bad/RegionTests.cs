using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class RegionTests
{
    [TestInitialize]
    public void UseEurope()
    {
        Environment.SetEnvironmentVariable("SHOP_REGION", "EU"); // expect: QCR-C001
    }

    [TestMethod]
    public void PricesInEuro()
    {
        Assert.AreEqual("EUR", Pricing.Currency());
    }
}
