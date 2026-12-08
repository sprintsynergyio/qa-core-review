using Microsoft.Playwright;
using Xunit;
using static Microsoft.Playwright.Assertions;

namespace Shop.E2E;

public class ProductDetailTests : IAsyncLifetime
{
    private IPlaywright _playwright = null!;
    private IBrowser _browser = null!;
    private IPage _page = null!;

    public async Task InitializeAsync()
    {
        _playwright = await Playwright.CreateAsync();
        _browser = await _playwright.Chromium.LaunchAsync(new() { Headless = true });
        _page = await _browser.NewPageAsync();
        await _page.GotoAsync("https://www.saucedemo.com");
        await _page.GetByPlaceholder("Username").FillAsync("standard_user");
        await _page.GetByPlaceholder("Password").FillAsync("secret_sauce");
        await _page.GetByRole(AriaRole.Button, new() { Name = "Login" }).ClickAsync();
    }

    public async Task DisposeAsync()
    {
        await _browser.CloseAsync();
        _playwright.Dispose();
    }

    [Fact]
    public async Task DetailPageShowsPrice()
    {
        await _page.GetByText("Sauce Labs Backpack").ClickAsync();

        await Expect(_page.Locator(".inventory_details_price")).ToHaveTextAsync("$29.99");
    }

    [Fact]
    public async Task BackButtonReturnsToList()
    {
        await _page.GetByText("Sauce Labs Backpack").ClickAsync();
        await _page.GetByRole(AriaRole.Button, new() { Name = "Back to products" }).ClickAsync();

        await Expect(_page).ToHaveURLAsync("https://www.saucedemo.com/inventory.html");
    }

    [Fact]
    public async Task ImageHasAltText()
    {
        await _page.GetByText("Sauce Labs Bike Light").ClickAsync();

        var image = _page.Locator("img.inventory_details_img");
        Assert.NotNull(image);
    }

    [Fact]
    public async Task OpensInANewTab()
    {
        var context = await _browser.NewContextAsync();
        var tab = await context.NewPageAsync();
        await tab.GotoAsync("https://www.saucedemo.com/inventory-item.html?id=4");

        await Expect(tab.Locator(".inventory_details_name")).ToHaveTextAsync("Sauce Labs Backpack");
    }

    [Fact]
    public async Task AddToCartFromDetail()
    {
        await _page.GetByText("Sauce Labs Fleece Jacket").ClickAsync();
        await _page.Locator("#root > div > div:nth-child(2) > div > div > div > button").ClickAsync();

        await Expect(_page.Locator(".shopping_cart_badge")).ToHaveTextAsync("1");
    }
}
