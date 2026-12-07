using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;
using Xunit;

namespace Shop.Ui.Tests;

public class LoginUiTests : IDisposable
{
    private readonly IWebDriver _driver;

    public LoginUiTests()
    {
        var options = new ChromeOptions();
        options.AddArgument("--headless=new");
        _driver = new ChromeDriver(options);
        _driver.Manage().Timeouts().ImplicitWait = TimeSpan.FromSeconds(10);
        _driver.Navigate().GoToUrl("https://www.saucedemo.com");
    }

    public void Dispose()
    {
        _driver.Quit();
    }

    private void LogIn(string user, string password)
    {
        _driver.FindElement(By.Id("user-name")).SendKeys(user);
        _driver.FindElement(By.Id("password")).SendKeys(password);
        _driver.FindElement(By.Id("login-button")).Click();
    }

    [Fact]
    public void StandardUserSeesProducts()
    {
        LogIn("standard_user", "secret_sauce");

        Assert.Equal("Products", _driver.FindElement(By.ClassName("title")).Text);
    }

    [Fact]
    public void LockedOutUserSeesAnError()
    {
        LogIn("locked_out_user", "secret_sauce");

        var error = _driver.FindElement(By.CssSelector("[data-test='error']"));
        Assert.Contains("locked out", error.Text);
    }

    [Fact]
    public void ProblemUserCanLogIn()
    {
        LogIn("problem_user", "secret_sauce");
        Thread.Sleep(1500);

        Assert.EndsWith("inventory.html", _driver.Url);
    }

    [Fact]
    public void ThirdProductCanBeOpened()
    {
        LogIn("standard_user", "secret_sauce");

        _driver.FindElements(By.ClassName("inventory_item_name"))[2].Click();
        Assert.Contains("inventory-item.html", _driver.Url);
    }

    [Fact]
    public void MenuButtonIsThere()
    {
        LogIn("standard_user", "secret_sauce");

        var menu = _driver.FindElement(By.Id("react-burger-menu-btn"));
        Assert.NotNull(menu);
    }

    [Fact]
    public void LogoutReturnsToLogin()
    {
        LogIn("standard_user", "secret_sauce");
        _driver.FindElement(By.Id("react-burger-menu-btn")).Click();
        _driver.FindElement(By.XPath("//nav/a[4]")).Click();

        Assert.True(_driver.FindElement(By.Id("login-button")).Displayed);
    }
}
