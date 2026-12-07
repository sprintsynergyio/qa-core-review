using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;
using Shop.E2E.Pages;

namespace Shop.E2E;

[TestFixture]
public class InventoryTests : PageTest
{
    [SetUp]
    public async Task LogIn()
    {
        await new LoginPage(Page).OpenAsync();
        await new LoginPage(Page).LogInAsync("standard_user");
    }

    private async Task ExpectPriceAsync(string name, string price)
    {
        var item = Page.Locator(".inventory_item").Filter(new() { HasText = name });
        await Expect(item.Locator(".inventory_item_price")).ToHaveTextAsync(price);
    }

    [Test]
    public async Task BackpackCosts2999()
    {
        await ExpectPriceAsync("Sauce Labs Backpack", "$29.99");
    }

    [Test]
    public async Task BikeLightCosts999()
    {
        await ExpectPriceAsync("Sauce Labs Bike Light", "$9.99");
    }

    [Test]
    public async Task ImagesAreLoaded()
    {
        Thread.Sleep(2000);
        var images = await Page.Locator("img.inventory_item_img").AllAsync();
        foreach (var image in images)
        {
            Assert.That(await image.GetAttributeAsync("src"), Does.Not.Contain("sl-404"));
        }
    }

    [Test]
    public async Task ProductTitleIsVisible()
    {
        Assert.That(await Page.Locator(".title").IsVisibleAsync(), Is.True);
    }

    [Test]
    public async Task DescriptionsAreNotEmpty()
    {
        var descriptions = await Page.Locator(".inventory_item_desc").AllTextContentsAsync();

        Assert.That(descriptions, Is.Not.Empty);
        Assert.That(descriptions, Has.All.Not.Empty);
    }

    [Test]
    public async Task FleeceJacketIsListed()
    {
        await Expect(Page.Locator("//div[@class='inventory_list']/div[4]//div[@class='inventory_item_name ']")).ToHaveTextAsync("Sauce Labs Fleece Jacket");
    }
}
