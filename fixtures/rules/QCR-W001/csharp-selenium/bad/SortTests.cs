using NUnit.Framework;
using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;
using OpenQA.Selenium.Support.UI;

namespace Shop.Tests;

public class SortTests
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
    public async Task SortsByPrice()
    {
        new SelectElement(_driver.FindElement(By.ClassName("product_sort_container"))).SelectByValue("lohi");
        await Task.Delay(1500); // expect: QCR-W001
        Assert.That(_driver.FindElement(By.ClassName("inventory_item_price")).Text, Is.EqualTo("$7.99"));
    }
}
