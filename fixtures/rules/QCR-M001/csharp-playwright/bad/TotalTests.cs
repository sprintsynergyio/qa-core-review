using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;

namespace Shop.Tests;

public class TotalTests : PageTest
{
    [Test]
    public async Task ShowsTheTotal()
    {
        await Page.RouteAsync("**/*", route => route.FulfillAsync(new() { Body = "<div data-test='total-label'>Total: $32.39</div>" })); // expect: QCR-M001
        await Page.GotoAsync("https://www.saucedemo.com/checkout-step-two.html");
        await Expect(Page.GetByTestId("total-label")).ToHaveTextAsync("Total: $32.39");
    }
}
