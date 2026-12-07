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
        await Page.Locator("xpath=//div[3]/div[2]/button[2]").ClickAsync(); // expect: QCR-S001
        await Expect(Page.GetByTestId("shopping-cart-badge")).ToHaveTextAsync("1");
    }
}
