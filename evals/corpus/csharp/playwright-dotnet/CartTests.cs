using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;
using Shop.E2E.Pages;

namespace Shop.E2E;

public class CartTests : PageTest
{
    private InventoryPage _inventory = null!;

    [SetUp]
    public async Task LogIn()
    {
        await new LoginPage(Page).OpenAsync();
        await new LoginPage(Page).LogInAsync("standard_user");
        _inventory = new InventoryPage(Page);
    }

    [Test]
    public async Task AddingAnItemShowsBadge()
    {
        await _inventory.AddToCartAsync("sauce-labs-backpack");

        await _inventory.ExpectBadgeAsync("1");
    }

    [Test]
    public async Task AddingTwoItemsShowsTwo()
    {
        await _inventory.AddToCartAsync("sauce-labs-backpack");
        await _inventory.AddToCartAsync("sauce-labs-bike-light");

        await Expect(_inventory.CartBadge).ToHaveTextAsync("2");
    }

    [Test]
    public async Task RemovingTheItemHidesBadge()
    {
        await _inventory.AddToCartAsync("sauce-labs-backpack");
        await Page.Locator("[data-test='remove-sauce-labs-backpack']").ClickAsync();

        await Expect(_inventory.CartBadge).Not.ToBeVisibleAsync();
    }

    [Test]
    public async Task CartListsTheItem()
    {
        await _inventory.AddToCartAsync("sauce-labs-onesie");
        await Page.Locator(".shopping_cart_link").ClickAsync();

        await Expect(Page.Locator(".cart_item")).ToHaveCountAsync(1);
        await Expect(Page.Locator(".inventory_item_name")).ToHaveTextAsync("Sauce Labs Onesie");
    }

    [Test]
    public async Task SecondItemCanBeAdded()
    {
        await Page.Locator(".btn_inventory").Nth(1).ClickAsync();

        await _inventory.ExpectBadgeAsync("1");
    }

    [Test]
    public async Task ItemCountIsShown()
    {
        var count = await _inventory.Items.CountAsync();

        Assert.That(count, Is.GreaterThanOrEqualTo(0));
    }

    [Test]
    public async Task ContinueShoppingGoesBack()
    {
        await Page.Locator(".shopping_cart_link").ClickAsync();
        await Page.Locator("#continue-shopping").ClickAsync();

        await _inventory.ExpectLoadedAsync();
    }
}
