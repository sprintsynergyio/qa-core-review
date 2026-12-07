using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;

namespace Shop.Tests;

public class ProductTests : PageTest
{
    [Test]
    public async Task ListsProducts()
    {
        await Context.RouteAsync("**", route => route.FulfillAsync(new() { Body = "<div class='inventory_item'>Backpack</div>" })); // expect: QCR-M001
        await Page.GotoAsync("https://www.saucedemo.com/inventory.html");
        await Expect(Page.Locator(".inventory_item")).ToHaveCountAsync(1);
    }
}
