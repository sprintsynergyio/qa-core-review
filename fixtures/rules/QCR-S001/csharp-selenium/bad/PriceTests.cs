using NUnit.Framework;
using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;
using OpenQA.Selenium.Support.UI;

namespace Shop.Tests;

public class PriceTests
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
    public void ShowsFirstPrice()
    {
        var price = _driver.FindElement(By.XPath("/html/body/div/div/div[2]/div[1]/div[2]")).Text; // expect: QCR-S001
        Assert.That(price, Is.EqualTo("$29.99"));
    }
}
