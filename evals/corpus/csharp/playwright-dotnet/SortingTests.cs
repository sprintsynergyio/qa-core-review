using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;
using Shop.E2E.Pages;

namespace Shop.E2E;

public class SortingTests : PageTest
{
    [SetUp]
    public async Task LogIn()
    {
        await new LoginPage(Page).OpenAsync();
        await new LoginPage(Page).LogInAsync("standard_user");
    }

    [Test]
    public async Task SortsByPriceLowToHigh()
    {
        await Page.Locator("[data-test='product-sort-container']").SelectOptionAsync("lohi");

        var prices = await Page.Locator(".inventory_item_price").AllTextContentsAsync();
        Assert.That(prices.First(), Is.EqualTo("$7.99"));
        Assert.That(prices.Last(), Is.EqualTo("$49.99"));
    }

    [Test]
    public async Task SortsByNameZToA()
    {
        await Page.Locator("[data-test='product-sort-container']").SelectOptionAsync("za");
        await Task.Delay(500);

        await Expect(Page.Locator(".inventory_item_name").First).ToHaveTextAsync("Test.allTheThings() T-Shirt (Red)");
    }

    [Test]
    public async Task SortChoiceSurvivesReload()
    {
        var context = await Browser.NewContextAsync(new() { StorageState = await Context.StorageStateAsync() });
        var page = await context.NewPageAsync();
        await page.GotoAsync("https://www.saucedemo.com/inventory.html");

        await Expect(page.Locator("[data-test='product-sort-container']")).ToHaveValueAsync("az");
    }

    [Test]
    public async Task AllSixProductsAreListed()
    {
        await Expect(Page.Locator(".inventory_item")).ToHaveCountAsync(6);
    }

    [Test]
    public async Task FirstProductHasAnAddButton()
    {
        var first = Page.Locator(".inventory_item").First;
        await Expect(first.GetByRole(AriaRole.Button)).ToHaveTextAsync("Add to cart");
    }

    [Test]
    public async Task SortMenuHasFourOptions()
    {
        var options = await Page.Locator("[data-test='product-sort-container'] option").AllTextContentsAsync();
        Assert.That(options, Has.Count.EqualTo(4));
    }
}
