using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;

namespace Shop.Tests;

public class ProductTests : PageTest
{
    [Test]
    public async Task ListsProducts()
    {
        await Context.RouteAsync("**/*.png", route => route.AbortAsync());
        await Page.GotoAsync("https://www.saucedemo.com/inventory.html");
        await Expect(Page.Locator(".inventory_item")).ToHaveCountAsync(6);
    }
}
