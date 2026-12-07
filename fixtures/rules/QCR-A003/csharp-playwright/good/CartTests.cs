using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;

namespace Shop.Tests;

public class CartTests : PageTest
{
    [Test]
    public async Task ShowsCheckout()
    {
        await Page.GotoAsync("https://www.saucedemo.com/cart.html");
        await Expect(Page.GetByRole(AriaRole.Button, new() { Name = "Checkout" })).ToBeEnabledAsync();
    }
}
