using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;

namespace Shop.Tests;

public class RowTests : PageTest
{
    [Test]
    public async Task ThirdItemHasAPrice()
    {
        await Page.GotoAsync("https://www.saucedemo.com/inventory.html");
        var row = Page.GetByTestId("inventory-item").Filter(new() { HasText = "Bolt T-Shirt" });
        await Expect(row.GetByTestId("inventory-item-price")).ToHaveTextAsync("$15.99");
    }
}
