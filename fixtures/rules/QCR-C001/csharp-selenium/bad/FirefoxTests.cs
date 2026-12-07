using NUnit.Framework;
using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;
using OpenQA.Selenium.Support.UI;

namespace Shop.Tests;

public class FirefoxTests
{
    [Test]
    public void ShowsTheLoginPage()
    {
        var driver = new OpenQA.Selenium.Firefox.FirefoxDriver(); // expect: QCR-C001
        driver.Navigate().GoToUrl("https://www.saucedemo.com");
        Assert.That(driver.Title, Is.EqualTo("Swag Labs"));
    }
}
