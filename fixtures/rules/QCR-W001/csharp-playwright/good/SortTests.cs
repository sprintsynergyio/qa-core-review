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
        await Expect(Page.GetByTestId("inventory-item-name").First).ToContainTextAsync("Test.allTheThings()");
    }
}
