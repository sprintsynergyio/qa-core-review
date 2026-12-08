using NUnit.Framework;
using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;
using OpenQA.Selenium.Support.UI;

namespace Shop.Tests;

public class FieldTests
{
    private readonly IWebDriver _driver = new OpenQA.Selenium.Edge.EdgeDriver(); // expect: QCR-C001

    [Test]
    public void ShowsTheCart()
    {
        _driver.Navigate().GoToUrl("https://www.saucedemo.com/cart.html");
        Assert.That(_driver.FindElement(By.ClassName("title")).Text, Is.EqualTo("Your Cart"));
    }
}
