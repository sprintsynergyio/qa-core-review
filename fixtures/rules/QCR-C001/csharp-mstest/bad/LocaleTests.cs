using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class LocaleTests
{
    [TestMethod]
    public void FormatsInGerman()
    {
        Environment.SetEnvironmentVariable("SHOP_LOCALE", "de-DE"); // expect: QCR-C001
        Assert.AreEqual("7,99 €", Prices.Format(7.99m));
    }
}
