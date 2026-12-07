using Xunit;

namespace Shop.Tests;

public class CartTests
{
    [Fact]
    public void AddsTheBackpack()
    {
        var cart = new Cart();
        cart.Add("backpack", 29.99m);
        Assert.Equal(29.99m, cart.Total);
    }

    [Fact] // expect: QCR-D001
    public void AddsTheBackpackToTheCart()
    {
        // the same steps, copied
        var cart = new Cart();
        cart.Add("backpack", 29.99m);
        Assert.Equal(29.99m, cart.Total);
    }
}
