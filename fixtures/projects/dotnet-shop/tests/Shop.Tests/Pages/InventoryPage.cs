using Microsoft.Playwright;

namespace Shop.Tests.Pages;

public class InventoryPage(IPage page)
{
    public Task ExpectLoadedAsync() => Assertions.Expect(page.Locator(".title")).ToHaveTextAsync("Products");
}
