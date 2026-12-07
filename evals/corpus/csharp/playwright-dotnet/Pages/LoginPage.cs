using Microsoft.Playwright;

namespace Shop.E2E.Pages;

public class LoginPage
{
    private readonly IPage _page;

    public LoginPage(IPage page) => _page = page;

    public ILocator Username => _page.GetByPlaceholder("Username");
    public ILocator Password => _page.GetByPlaceholder("Password");
    public ILocator Error => _page.Locator("[data-test='error']");

    public async Task OpenAsync() => await _page.GotoAsync("https://www.saucedemo.com");

    public async Task LogInAsync(string user, string password = "secret_sauce")
    {
        await Username.FillAsync(user);
        await Password.FillAsync(password);
        await _page.GetByRole(AriaRole.Button, new() { Name = "Login" }).ClickAsync();
    }
}
