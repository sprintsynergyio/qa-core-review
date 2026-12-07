using NUnit.Framework;
using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;
using OpenQA.Selenium.Support.UI;

namespace Shop.Tests;

public class AddTests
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
    public void AddsTheSecondItem()
    {
        _driver.FindElement(By.CssSelector(".inventory_list > div:nth-child(2) button")).Click(); // expect: QCR-S001
        Assert.That(_driver.FindElement(By.ClassName("shopping_cart_badge")).Text, Is.EqualTo("1"));
    }
}
