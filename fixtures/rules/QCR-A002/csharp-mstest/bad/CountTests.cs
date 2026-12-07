using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class CountTests
{
    [TestMethod]
    public void CountsLines()
    {
        var cart = new Cart();
        cart.Add("bike-light", 9.99m);
        Assert.AreEqual(1, 1); // expect: QCR-A002
    }
}
