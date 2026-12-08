using NUnit.Framework;
using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;
using OpenQA.Selenium.Support.UI;

namespace Shop.Tests;

public class MenuTests
{
    private IWebDriver _driver = null!;

    [SetUp]
    public void Open()
    {
        _driver = new ChromeDriver();
        _driver.Navigate().GoToUrl("https://www.saucedemo.com/inventory.html");
    }

    [TearDown]
    public void Close() => _driver.Quit();

    [Test]
    public void OpensTheMenu()
    {
        _driver.FindElement(By.Id("react-burger-menu-btn")).Click();
        var link = new WebDriverWait(_driver, TimeSpan.FromSeconds(5)).Until(d => d.FindElement(By.Id("logout_sidebar_link")));
        Assert.That(link.Displayed, Is.True);
    }
}
