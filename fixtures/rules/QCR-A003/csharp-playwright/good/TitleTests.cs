using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;

namespace Shop.Tests;

public class TitleTests : PageTest
{
    [Test]
    public async Task ShowsProducts()
    {
        await Page.GotoAsync("https://www.saucedemo.com/inventory.html");
        await Expect(Page.GetByText("Products")).ToBeVisibleAsync();
    }
}
