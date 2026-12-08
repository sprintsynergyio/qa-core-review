using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;

namespace Shop.Tests;

public class TotalTests : PageTest
{
    [Test]
    public async Task ShowsTheTotal()
    {
        await Page.RouteAsync("**/api/tax", route => route.FulfillAsync(new() { Json = new { rate = 0.08 } }));
        await Page.GotoAsync("https://www.saucedemo.com/checkout-step-two.html");
        await Expect(Page.GetByTestId("total-label")).ToHaveTextAsync("Total: $32.39");
    }
}
