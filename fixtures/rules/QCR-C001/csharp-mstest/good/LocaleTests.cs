using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class LocaleTests
{
    [TestMethod]
    public void FormatsInGerman()
    {
        Environment.SetEnvironmentVariable("SHOP_LOCALE", "de-DE");
        try
        {
            Assert.AreEqual("7,99 €", Prices.Format(7.99m));
        }
        finally
        {
            Environment.SetEnvironmentVariable("SHOP_LOCALE", null);
        }
    }
}
