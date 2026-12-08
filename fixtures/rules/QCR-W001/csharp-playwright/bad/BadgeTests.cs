using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;

namespace Shop.Tests;

public class BadgeTests : PageTest
{
    [Test]
    public async Task ShowsOneItem()
    {
        await Page.GotoAsync("https://www.saucedemo.com/inventory.html");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Add to cart" }).First.ClickAsync();
        await Page.WaitForTimeoutAsync(2000); // expect: QCR-W001
        await Expect(Page.GetByTestId("shopping-cart-badge")).ToHaveTextAsync("1");
    }
}
