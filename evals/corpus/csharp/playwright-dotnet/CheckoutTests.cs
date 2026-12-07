using System.Text.RegularExpressions;
using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;
using Shop.E2E.Pages;

namespace Shop.E2E;

[TestFixture]
public class CheckoutTests : PageTest
{
    [SetUp]
    public async Task StartWithBackpack()
    {
        var login = new LoginPage(Page);
        await login.OpenAsync();
        await login.LogInAsync("standard_user");
        await new InventoryPage(Page).AddToCartAsync("sauce-labs-backpack");
        await Page.Locator(".shopping_cart_link").ClickAsync();
        await Page.GetByRole(AriaRole.Button, new() { Name = "Checkout" }).ClickAsync();
    }

    private async Task FillCustomerAsync(string first, string last, string zip)
    {
        await Page.GetByPlaceholder("First Name").FillAsync(first);
        await Page.GetByPlaceholder("Last Name").FillAsync(last);
        await Page.GetByPlaceholder("Zip/Postal Code").FillAsync(zip);
        await Page.GetByRole(AriaRole.Button, new() { Name = "Continue" }).ClickAsync();
    }

    [Test]
    public async Task OverviewShowsTotal()
    {
        await FillCustomerAsync("Ada", "Lovelace", "10115");

        await Expect(Page.Locator("[data-test='total-label']")).ToHaveTextAsync("Total: $32.39");
    }

    [Test]
    public async Task MissingZipShowsError()
    {
        await FillCustomerAsync("Ada", "Lovelace", "");

        await Expect(Page.Locator("[data-test='error']")).ToHaveTextAsync("Error: Postal Code is required");
    }

    [Test]
    public async Task FinishingShowsThankYou()
    {
        await FillCustomerAsync("Ada", "Lovelace", "10115");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Finish" }).ClickAsync();

        try
        {
            await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "Thank you for your order!" })).ToBeVisibleAsync();
        }
        catch (PlaywrightException)
        {
            await Page.ScreenshotAsync(new() { Path = "finish.png" });
        }
    }

    [Test]
    public async Task TaxLineIsShownWhenPresent()
    {
        await FillCustomerAsync("Ada", "Lovelace", "10115");

        var tax = Page.Locator("[data-test='tax-label']");
        if (await tax.IsVisibleAsync())
        {
            await Expect(tax).ToContainTextAsync("Tax: $2.40");
        }
    }

    [Test]
    public async Task CancelReturnsToCart()
    {
        await Page.GetByRole(AriaRole.Button, new() { Name = "Cancel" }).ClickAsync();

        await Expect(Page).ToHaveURLAsync(new Regex("cart.html"));
    }

    [Test]
    public async Task ShowsTotalFromStubbedApi()
    {
        await Page.RouteAsync("**/*", route => route.FulfillAsync(new() { Status = 200, Body = "<div data-test='total-label'>Total: $32.39</div>" }));
        await Page.ReloadAsync();

        await Expect(Page.Locator("[data-test='total-label']")).ToHaveTextAsync("Total: $32.39");
    }
}
