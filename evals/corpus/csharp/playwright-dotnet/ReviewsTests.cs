using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;
using Shop.E2E.Pages;

namespace Shop.E2E;

[TestFixture]
public class ReviewsTests : PageTest
{
    public override BrowserNewContextOptions ContextOptions() => new() { Locale = "en-US", ViewportSize = new() { Width = 1280, Height = 800 } };

    [SetUp]
    public async Task LogIn()
    {
        await new LoginPage(Page).OpenAsync();
        await new LoginPage(Page).LogInAsync("standard_user");
    }

    [Test]
    public async Task ProductNamesAreUnique()
    {
        var names = await Page.Locator(".inventory_item_name").AllInnerTextsAsync();

        Assert.That(names, Is.Unique);
    }

    [Test]
    public async Task HoveringShowsPointer()
    {
        var item = Page.GetByText("Sauce Labs Backpack");
        await item.HoverAsync();

        await Expect(item).ToHaveCSSAsync("cursor", "pointer");
    }

    [Test]
    public async Task PricesAreShownWithDollars()
    {
        var prices = await Page.Locator(".inventory_item_price").AllInnerTextsAsync();

        Assert.That(prices, Is.All.StartsWith("$"));
    }

    [Test]
    public async Task DetailOpensInPopup()
    {
        var popupTask = Page.WaitForPopupAsync();
        await Page.EvaluateAsync("window.open('/inventory-item.html?id=4')");
        var popup = await popupTask;

        await Expect(popup).ToHaveURLAsync(new System.Text.RegularExpressions.Regex("id=4"));
    }

    [Test]
    public async Task ThrowsWhenItemIsMissing()
    {
        Assert.ThatAsync(async () => await Page.Locator("#no-such-item").ClickAsync(new() { Timeout = 1000 }), Throws.InstanceOf<TimeoutException>());
    }

    [Test]
    public async Task FooterLinksExist()
    {
        var links = Page.Locator("footer .social a");

        await Expect(links).ToHaveCountAsync(3);
        Assert.That(await links.Nth(0).GetAttributeAsync("href"), Does.Contain("twitter"));
    }

    [Test]
    public async Task BurgerMenuOpens()
    {
        await Page.ClickAsync("#react-burger-menu-btn");

        Assert.That(await Page.IsVisibleAsync(".bm-menu"), Is.True);
    }
}
