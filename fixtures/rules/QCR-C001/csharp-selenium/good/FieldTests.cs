using NUnit.Framework;
using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;
using OpenQA.Selenium.Support.UI;

namespace Shop.Tests;

public class FieldTests : IDisposable
{
    private readonly IWebDriver _driver = new OpenQA.Selenium.Edge.EdgeDriver();

    public void Dispose() => _driver.Quit();

    [Test]
    public void ShowsTheCart()
    {
        _driver.Navigate().GoToUrl("https://www.saucedemo.com/cart.html?from=menu");
        Assert.That(_driver.FindElement(By.ClassName("title")).Text, Is.EqualTo("Your Cart"));
    }
}
