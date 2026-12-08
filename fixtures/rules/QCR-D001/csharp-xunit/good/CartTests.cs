using Xunit;

namespace Shop.Tests;

public class CartTests
{
    [Fact]
    public void AddsTheBackpack()
    {
        var cart = new Cart();
        cart.Add("backpack", 29.99m);
        Assert.Single(cart.Lines);
    }

    [Fact]
    public void AddsTheBikeLight()
    {
        var cart = new Cart();
        cart.Add("bike-light", 9.99m);
        Assert.Equal(9.99m, cart.Total);
    }
}
