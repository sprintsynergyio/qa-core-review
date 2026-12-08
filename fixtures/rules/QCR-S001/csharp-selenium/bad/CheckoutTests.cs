using NUnit.Framework;
using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;
using OpenQA.Selenium.Support.UI;

namespace Shop.Tests;

public class CheckoutTests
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
    public void OpensTheCart()
    {
        _driver.FindElement(By.ClassName("css-1q2w3e4")).Click(); // expect: QCR-S001
        Assert.That(_driver.Url, Does.EndWith("/cart.html"));
    }
}
