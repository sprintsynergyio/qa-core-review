using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;

namespace Shop.Tests;

public class LoginTests : PageTest
{
    [Test]
    public async Task ShowsTheError()
    {
        await Page.GotoAsync("https://www.saucedemo.com");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Login" }).ClickAsync();
        Expect(Page.GetByTestId("error")).ToContainTextAsync("Username is required"); // expect: QCR-A003
    }
}
