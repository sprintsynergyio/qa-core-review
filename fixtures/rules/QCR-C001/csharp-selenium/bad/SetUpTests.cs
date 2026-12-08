using NUnit.Framework;
using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;
using OpenQA.Selenium.Support.UI;

namespace Shop.Tests;

public class SetUpTests
{
    private IWebDriver _driver = null!;

    [SetUp]
    public void Open()
    {
        _driver = new ChromeDriver(); // expect: QCR-C001
    }

    [Test]
    public void ShowsTheProducts()
    {
        _driver.Navigate().GoToUrl("https://www.saucedemo.com/inventory.html");
        Assert.That(_driver.FindElement(By.ClassName("title")).Text, Is.EqualTo("Products"));
    }
}
