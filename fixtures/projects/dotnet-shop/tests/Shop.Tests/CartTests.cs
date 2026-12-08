using NUnit.Framework;

namespace Shop.Tests;

public class CartTests
{
    [Test]
    public void AddsThePrice()
    {
        var cart = new Cart();
        cart.Add(29.99m);
        Assert.That(cart.Total, Is.EqualTo(29.99m));
    }
}
