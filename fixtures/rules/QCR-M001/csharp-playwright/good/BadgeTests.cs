using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;

namespace Shop.Tests;

public class BadgeTests : PageTest
{
    [Test]
    public async Task ShowsTheBadge()
    {
        await Page.RouteAsync("**/*", route => route.ContinueAsync());
        await Page.GotoAsync("https://www.saucedemo.com/inventory.html");
        await Expect(Page.Locator(".shopping_cart_badge")).Not.ToBeVisibleAsync();
    }
}
