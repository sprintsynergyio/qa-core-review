using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;

namespace Shop.Tests;

public class AddTests : PageTest
{
    [Test]
    public async Task AddsTheSecondItem()
    {
        await Page.GotoAsync("https://www.saucedemo.com/inventory.html");
        await Page.GetByTestId("add-to-cart-sauce-labs-bike-light").ClickAsync();
        await Expect(Page.GetByTestId("shopping-cart-badge")).ToHaveTextAsync("1");
    }
}
