using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;

namespace Shop.Tests;

public class LinkTests : PageTest
{
    [Test]
    public async Task OpensTheProduct()
    {
        await Page.GotoAsync("https://www.saucedemo.com/inventory.html");
        await Page.GetByRole(AriaRole.Link, new() { Name = "Sauce Labs Backpack" }).ClickAsync();
        await Expect(Page).ToHaveURLAsync("https://www.saucedemo.com/inventory-item.html?id=4");
    }
}
