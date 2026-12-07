using Microsoft.VisualStudio.TestTools.UnitTesting;
using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;
using OpenQA.Selenium.Firefox;

namespace Shop.Ui.Tests;

[TestClass]
public class BrowserSmokeTests
{
    private const string BaseUrl = "https://www.saucedemo.com";

    [TestMethod]
    public void ChromeShowsTheLoginPage()
    {
        using var driver = new ChromeDriver();
        driver.Navigate().GoToUrl(BaseUrl);

        Assert.AreEqual("Swag Labs", driver.Title);
    }

    [TestMethod]
    public void FirefoxShowsTheLoginPage()
    {
        var driver = new FirefoxDriver();
        driver.Navigate().GoToUrl(BaseUrl);

        Assert.AreEqual("Swag Labs", driver.Title);
    }

    [TestMethod]
    public void LoginButtonHasItsLabel()
    {
        IWebDriver driver = new ChromeDriver();
        try
        {
            driver.Navigate().GoToUrl(BaseUrl);
            Assert.AreEqual("Login", driver.FindElement(By.Id("login-button")).GetAttribute("value"));
        }
        finally
        {
            driver.Quit();
        }
    }

    [TestMethod]
    public void FooterIsShownAfterLogin()
    {
        using (var driver = new ChromeDriver())
        {
            driver.Navigate().GoToUrl(BaseUrl);
            driver.FindElement(By.Id("user-name")).SendKeys("standard_user");
            driver.FindElement(By.Id("password")).SendKeys("secret_sauce");
            driver.FindElement(By.Id("login-button")).Click();

            Assert.IsTrue(driver.FindElement(By.ClassName("footer_copy")).Displayed);
        }
    }

    [TestMethod]
    public void TwitterLinkPointsToTheShop()
    {
        using var driver = new ChromeDriver();
        driver.Navigate().GoToUrl(BaseUrl);
        driver.FindElement(By.Id("user-name")).SendKeys("standard_user");
        driver.FindElement(By.Id("password")).SendKeys("secret_sauce");
        driver.FindElement(By.Id("login-button")).Click();

        var link = driver.FindElement(By.CssSelector("footer > ul > li.social_twitter > a"));
        Assert.IsTrue(link.GetAttribute("href").Contains("twitter.com"));
    }

    [TestMethod]
    public void ErrorCanBeDismissed()
    {
        using var driver = new ChromeDriver();
        driver.Navigate().GoToUrl(BaseUrl);
        driver.FindElement(By.Id("login-button")).Click();
        driver.FindElement(By.ClassName("error-button")).Click();

        Assert.AreEqual(0, driver.FindElements(By.CssSelector("[data-test='error']")).Count);
    }
}
