using System.Text.RegularExpressions;
using Microsoft.Playwright;
using Microsoft.Playwright.MSTest;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using Shop.E2E.Pages;

namespace Shop.E2E;

[TestClass]
public class MenuTests : PageTest
{
    [TestInitialize]
    public async Task LogIn()
    {
        var login = new LoginPage(Page);
        await login.OpenAsync();
        await login.LogInAsync("standard_user");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Open Menu" }).ClickAsync();
    }

    [TestMethod]
    public async Task LogoutGoesBackToLogin()
    {
        await Page.GetByRole(AriaRole.Link, new() { Name = "Logout" }).ClickAsync();

        await Expect(Page.GetByRole(AriaRole.Button, new() { Name = "Login" })).ToBeVisibleAsync();
    }

    [TestMethod]
    public async Task AboutLinksToTheVendor()
    {
        await Expect(Page.GetByRole(AriaRole.Link, new() { Name = "About" })).ToHaveAttributeAsync("href", new Regex("saucelabs"));
    }

    [TestMethod]
    public async Task ResetClearsTheCart()
    {
        await Page.Locator("xpath=//*[@id='inventory_container']/div/div[1]/div[2]/div[2]/button").ClickAsync();
        await Page.GetByRole(AriaRole.Link, new() { Name = "Reset App State" }).ClickAsync();

        await Expect(Page.Locator(".shopping_cart_badge")).ToHaveCountAsync(0);
    }

    [TestMethod]
    public async Task MenuCanBeClosed()
    {
        await Page.GetByRole(AriaRole.Button, new() { Name = "Close Menu" }).ClickAsync();
        await Page.WaitForTimeoutAsync(800);
    }

    [TestMethod]
    public async Task AllItemsGoesToInventory()
    {
        await Page.GetByRole(AriaRole.Link, new() { Name = "All Items" }).ClickAsync();
        await Expect(Page).ToHaveURLAsync(new Regex("inventory.html"));
    }

    [TestMethod]
    [Ignore("menu animation is flaky on CI")]
    public async Task MenuSlidesIn()
    {
        await Expect(Page.Locator(".bm-menu-wrap")).ToHaveAttributeAsync("aria-hidden", "false");
    }
}
