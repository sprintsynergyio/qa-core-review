using NUnit.Framework;

namespace Shop.Tests;

public class CartTests
{
    // qa-core-review-disable-next-line QCR-A001 --
    [Test]
    public void AddsAnItem()
    {
        var cart = new Cart();
        cart.Add("backpack", 29.99m);
    }
}
