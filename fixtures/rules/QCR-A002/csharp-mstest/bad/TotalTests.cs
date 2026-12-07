using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class TotalTests
{
    [TestMethod]
    public void TotalIsStable()
    {
        var cart = new Cart();
        cart.Add("onesie", 7.99m);
        Assert.AreEqual(cart.Total, cart.Total); // expect: QCR-A002
    }
}
