using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;

namespace Shop.Tests;

public class MenuTests : PageTest
{
    [Test]
    public async Task OpensTheMenu()
    {
        await Page.GotoAsync("https://www.saucedemo.com/inventory.html");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Open Menu" }).ClickAsync();
        Thread.Sleep(500); // expect: QCR-W001
        await Expect(Page.GetByRole(AriaRole.Link, new() { Name = "Logout" })).ToBeVisibleAsync();
    }
}
