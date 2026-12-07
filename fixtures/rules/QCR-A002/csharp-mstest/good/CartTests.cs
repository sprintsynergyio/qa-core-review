using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class CartTests
{
    [TestMethod]
    public void AddsAnItem()
    {
        var cart = new Cart();
        cart.Add("backpack", 29.99m);
        Assert.IsTrue(cart.Contains("backpack"));
    }
}
