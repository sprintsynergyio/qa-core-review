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
        Thread.Sleep(TimeSpan.FromSeconds(1)); // expect: QCR-W001
        Assert.That(_driver.FindElement(By.Id("logout_sidebar_link")).Displayed, Is.True);
    }
}
