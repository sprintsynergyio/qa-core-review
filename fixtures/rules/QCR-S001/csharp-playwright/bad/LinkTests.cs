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
        await Page.Locator("main > div > div > div > a").ClickAsync(); // expect: QCR-S001
        await Expect(Page).ToHaveURLAsync("https://www.saucedemo.com/inventory-item.html?id=4");
    }
}
