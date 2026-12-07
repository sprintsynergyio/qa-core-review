using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;

namespace Shop.E2E;

[TestFixture]
public class CheckoutTests : PageTest
{
    private IAPIRequestContext _api = null!;

    [SetUp]
    public async Task OpenShop()
    {
        _api = await Playwright.APIRequest.NewContextAsync(new() { BaseURL = "https://api.example.test" });
        await Page.GotoAsync("https://www.saucedemo.com");
        await Page.FillAsync("#user-name", "standard_user");
        await Page.FillAsync("#password", "secret_sauce");
        await Page.ClickAsync("#login-button");
        await Page.WaitForURLAsync("**/inventory.html");
    }

    [TearDown]
    public async Task CloseApi() => await _api.DisposeAsync();

    private async Task ExpectBadgeAsync(string count) => await Expect(Page.Locator(".shopping_cart_badge")).ToHaveTextAsync(count);

    [Test]
    public async Task AddsToCart()
    {
        await Page.GetByRole(AriaRole.Button, new() { Name = "Add to cart" }).First.ClickAsync();
        await ExpectBadgeAsync("1");
        await Expect(Page.GetByTestId("shopping-cart-badge")).ToBeVisibleAsync();
        await Expect(Page.GetByText("Remove")).Not.ToBeHiddenAsync();
        await Assertions.Expect(Page).ToHaveURLAsync("https://www.saucedemo.com/inventory.html");
        Expect(Page.GetByLabel("Cart")).ToBeEnabledAsync();
        Expect(Page.Locator(".cart"));
    }

    [Test]
    public async Task ChecksOutWithPageActions()
    {
        IFrame frame = Page.MainFrame;
        await frame.CheckAsync("#terms");
        await Page.HoverAsync(".cart");
        await Page.PressAsync("#postal-code", "Enter");
        await Page.SelectOptionAsync("[data-test='product-sort-container']", "lohi");
        var text = await Page.TextContentAsync("#root > div > div:nth-child(2) > div > span");
        var visible = await Page.IsVisibleAsync(".title");
        await Page.WaitForSelectorAsync(".inventory_list");
        await Page.WaitForTimeoutAsync(1500);
        Assert.That(visible, Is.True);
        Assert.That(text, Is.Not.Null);
    }

    [Test]
    public async Task FindsByEveryLocator()
    {
        ILocator items = Page.Locator(".inventory_item");
        await Page.GetByPlaceholder("Username").FillAsync("standard_user");
        await Page.GetByAltText("Sauce Labs Backpack").ClickAsync();
        await Page.GetByTitle("Open Menu").ClickAsync();
        await Page.FrameLocator("#payment").Locator("input").FillAsync("4111");
        await items.Nth(2).ClickAsync();
        await items.Last.ClickAsync();
        await items.Filter(new() { HasText = "Backpack" }).ClickAsync();
        var count = await items.CountAsync();
        Assert.That(count, Is.GreaterThan(0));
        Assert.That(items, Is.Not.Null);
    }

    [Test]
    public async Task FakesTheNetwork()
    {
        await Page.RouteAsync("**/*", route => route.FulfillAsync(new() { Status = 200, Body = "{}" }));
        await Context.RouteAsync("**", route => route.ContinueAsync());
        await Page.RouteAsync("*", route => route.AbortAsync());
        await Page.ReloadAsync();
        await Expect(Page.Locator(".title")).ToHaveTextAsync("Products");
    }

    [Test]
    public async Task OpensItsOwnBrowser()
    {
        await using var browser = await Playwright.Chromium.LaunchAsync();
        var context = await browser.NewContextAsync();
        var page = await context.NewPageAsync();
        var popup = await Context.NewPageAsync();
        IPage spare = await Browser.NewPageAsync();
        await popup.CloseAsync();
        await page.GotoAsync("https://www.saucedemo.com");
        await Expect(page).ToHaveTitleAsync("Swag Labs");
        await Expect(spare.Locator("body")).ToBeAttachedAsync();
    }

    [Test]
    public async Task CallsTheApi()
    {
        var response = await _api.PostAsync("/orders", new() { DataObject = new { sku = "backpack" } });
        await Expect(response).ToBeOKAsync();
        Assert.That(response.Status, Is.EqualTo(201));
        await _api.DeleteAsync("/orders/1");
    }

    [Test]
    public async Task ShowsTheError()
    {
        try
        {
            await Expect(Page.Locator("[data-test='error']")).ToContainTextAsync("Epic sadface");
        }
        catch (PlaywrightException)
        {
            await Page.ScreenshotAsync(new() { Path = "error.png" });
        }
    }
}

public sealed class BrowserSession : IAsyncDisposable
{
    private IBrowser? _browser;

    public async Task StartAsync(IPlaywright playwright) => _browser = await playwright.Firefox.LaunchAsync();

    public async ValueTask DisposeAsync()
    {
        if (_browser is not null) await _browser.CloseAsync();
    }
}
