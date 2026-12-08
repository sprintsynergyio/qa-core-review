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
        Expect(Page.GetByText("Products")); // expect: QCR-A003
    }
}
