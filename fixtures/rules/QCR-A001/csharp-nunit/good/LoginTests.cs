using NUnit.Framework;

namespace Shop.Tests;

public class LoginTests
{
    [Test]
    public void UserCanLogIn()
    {
        using var driver = new OpenQA.Selenium.Chrome.ChromeDriver();
        driver.Navigate().GoToUrl("https://www.saucedemo.com");
        driver.FindElement(OpenQA.Selenium.By.Id("login-button")).Click();
        Assert.That(driver.Url, Does.EndWith("/inventory.html"));
    }
}
