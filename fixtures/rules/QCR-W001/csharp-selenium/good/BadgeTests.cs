using NUnit.Framework;
using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;
using OpenQA.Selenium.Support.UI;

namespace Shop.Tests;

public class BadgeTests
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
    public void ShowsOneItem()
    {
        _driver.FindElement(By.Id("add-to-cart-sauce-labs-backpack")).Click();
        var wait = new WebDriverWait(_driver, TimeSpan.FromSeconds(10));
        Assert.That(wait.Until(d => d.FindElement(By.ClassName("shopping_cart_badge")).Text), Is.EqualTo("1"));
    }
}
