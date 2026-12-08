using NUnit.Framework;

namespace Shop.Tests;

public class CartTests
{
    [Test] // expect: QCR-A001
    public void AddsAnItem()
    {
        var cart = new Cart();
        cart.Add("backpack", 29.99m);
    }
}
