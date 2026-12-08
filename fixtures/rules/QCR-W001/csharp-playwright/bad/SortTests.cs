using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;

namespace Shop.Tests;

public class SortTests : PageTest
{
    [Test]
    public async Task SortsByName()
    {
        await Page.GotoAsync("https://www.saucedemo.com/inventory.html");
        await Page.GetByTestId("product-sort-container").SelectOptionAsync("za");
        await Task.Delay(TimeSpan.FromMilliseconds(800)); // expect: QCR-W001
        await Expect(Page.GetByTestId("inventory-item-name").First).ToContainTextAsync("Test.allTheThings()");
    }
}
