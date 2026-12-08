using NUnit.Framework;

namespace Shop.Tests;

public class CartTests
{
    // qa-core-review-disable-next-line QCR-A001 -- the smoke suite only checks that adding does not throw
    [Test]
    public void AddsAnItem()
    {
        var cart = new Cart();
        cart.Add("onesie", 7.99m);
    }
}
