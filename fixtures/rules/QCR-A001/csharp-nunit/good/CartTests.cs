using NUnit.Framework;

namespace Shop.Tests;

public class CartTests
{
    [Test]
    public void AddsAnItem()
    {
        var cart = new Cart();
        cart.Add("backpack", 29.99m);
        Assert.That(cart.Total, Is.EqualTo(29.99m));
    }
}
