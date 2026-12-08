using System.Text.RegularExpressions;
using Microsoft.Playwright;
using static Microsoft.Playwright.Assertions;

namespace Shop.E2E.Pages;

public class InventoryPage
{
    private readonly IPage _page;

    public InventoryPage(IPage page) => _page = page;

    public ILocator Items => _page.Locator(".inventory_item");
    public ILocator CartBadge => _page.Locator(".shopping_cart_badge");

    public Task AddToCartAsync(string sku) => _page.Locator($"[data-test='add-to-cart-{sku}']").ClickAsync();

    public async Task ExpectLoadedAsync()
    {
        await Expect(_page).ToHaveURLAsync(new Regex("inventory.html"));
        await Expect(_page.Locator(".title")).ToHaveTextAsync("Products");
    }

    public async Task ExpectBadgeAsync(string count) => await Expect(CartBadge).ToHaveTextAsync(count);
}
