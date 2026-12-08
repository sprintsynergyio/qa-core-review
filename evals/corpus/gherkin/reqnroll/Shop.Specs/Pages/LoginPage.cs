using FluentAssertions;
using OpenQA.Selenium;

namespace Shop.Specs.Pages;

public class LoginPage
{
    private readonly IWebDriver _driver;

    public LoginPage(IWebDriver driver)
    {
        _driver = driver;
    }

    public void Open() => _driver.Navigate().GoToUrl("https://www.saucedemo.com/");

    public void SignIn(string user, string password = "secret_sauce")
    {
        _driver.FindElement(By.Id("user-name")).SendKeys(user);
        _driver.FindElement(By.Id("password")).SendKeys(password);
        _driver.FindElement(By.Id("login-button")).Click();
    }

    public string Error => _driver.FindElement(By.CssSelector("[data-test='error']")).Text;

    public void ShouldShowInventory()
    {
        _driver.Url.Should().EndWith("/inventory.html");
    }
}
