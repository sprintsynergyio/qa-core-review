using System.Text.RegularExpressions;
using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;
using Shop.E2E.Pages;

namespace Shop.E2E;

[Parallelizable(ParallelScope.Self)]
[TestFixture]
public class LoginTests : PageTest
{
    private LoginPage _login = null!;

    [SetUp]
    public async Task OpenLogin()
    {
        _login = new LoginPage(Page);
        await _login.OpenAsync();
    }

    [Test]
    public async Task StandardUserReachesInventory()
    {
        await _login.LogInAsync("standard_user");

        await new InventoryPage(Page).ExpectLoadedAsync();
    }

    [Test]
    public async Task LockedOutUserSeesError()
    {
        await _login.LogInAsync("locked_out_user");

        await Expect(_login.Error).ToContainTextAsync("locked out");
    }

    [Test]
    public async Task EmptyPasswordIsRequired()
    {
        await _login.Username.FillAsync("standard_user");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Login" }).ClickAsync();

        Expect(_login.Error).ToHaveTextAsync("Epic sadface: Password is required");
    }

    [Test]
    public async Task PerformanceUserLogsInEventually()
    {
        await _login.LogInAsync("performance_glitch_user");
        await Page.WaitForTimeoutAsync(5000);

        await Expect(Page).ToHaveURLAsync(new Regex("inventory.html"));
    }

    [Test]
    public async Task LoginButtonIsThere()
    {
        Assert.That(Page.GetByRole(AriaRole.Button, new() { Name = "Login" }), Is.Not.Null);
    }

    [Test]
    public async Task ProblemUserLogsIn()
    {
        await _login.LogInAsync("problem_user");
    }
}
