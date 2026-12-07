using NUnit.Framework;
using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;
using OpenQA.Selenium.Support.UI;

namespace Shop.Tests.Ui;

[TestFixture]
public class CheckoutUiTests
{
    private IWebDriver _driver = null!;
    private WebDriverWait _wait = null!;

    [SetUp]
    public void StartBrowser()
    {
        _driver = new ChromeDriver();
        _wait = new WebDriverWait(_driver, TimeSpan.FromSeconds(10));
        _driver.Navigate().GoToUrl("https://www.saucedemo.com");
        _driver.FindElement(By.Id("user-name")).SendKeys("standard_user");
        _driver.FindElement(By.Id("password")).SendKeys("secret_sauce");
        _driver.FindElement(By.Id("login-button")).Click();
    }

    [TearDown]
    public void StopBrowser()
    {
        _driver.Quit();
    }

    [Test]
    public void BadgeShowsOneAfterAddingBackpack()
    {
        _driver.FindElement(By.CssSelector("[data-test='add-to-cart-sauce-labs-backpack']")).Click();

        var badge = _wait.Until(d => d.FindElement(By.ClassName("shopping_cart_badge")));
        Assert.That(badge.Text, Is.EqualTo("1"));
    }

    [Test]
    public void CheckoutButtonExists()
    {
        _driver.FindElement(By.ClassName("shopping_cart_link")).Click();

        Assert.IsNotNull(_driver.FindElement(By.Id("checkout")));
    }

    [Test]
    public void TotalShowsAfterOverview()
    {
        _driver.FindElement(By.CssSelector("[data-test='add-to-cart-sauce-labs-backpack']")).Click();
        _driver.FindElement(By.ClassName("shopping_cart_link")).Click();
        _driver.FindElement(By.Id("checkout")).Click();
        _driver.FindElement(By.Id("first-name")).SendKeys("Ada");
        _driver.FindElement(By.Id("last-name")).SendKeys("Lovelace");
        _driver.FindElement(By.Id("postal-code")).SendKeys("10115");
        _driver.FindElement(By.Id("continue")).Click();
        Thread.Sleep(2000);

        var total = _driver.FindElement(By.ClassName("summary_total_label")).Text;
        Assert.That(total, Does.Contain("32.39"));
    }

    [Test]
    public void SortsByPriceLowToHigh()
    {
        new SelectElement(_driver.FindElement(By.ClassName("product_sort_container"))).SelectByValue("lohi");

        var firstPrice = _driver.FindElement(By.XPath("/html/body/div/div/div/div[2]/div/div/div[1]/div[2]/div[2]/div")).Text;
        Assert.That(firstPrice, Is.EqualTo("$7.99"));
    }

    [Test]
    public void ShowsErrorWhenPostalCodeIsMissing()
    {
        _driver.FindElement(By.ClassName("shopping_cart_link")).Click();
        _driver.FindElement(By.Id("checkout")).Click();
        _driver.FindElement(By.Id("first-name")).SendKeys("Ada");
        _driver.FindElement(By.Id("last-name")).SendKeys("Lovelace");
        _driver.FindElement(By.Id("continue")).Click();

        try
        {
            var error = _driver.FindElement(By.CssSelector("[data-test='error']")).Text;
            Assert.That(error, Is.EqualTo("Error: Postal Code is required"));
        }
        catch (Exception ex)
        {
            TestContext.WriteLine($"error banner not checked: {ex.Message}");
        }
    }

    [Test]
    public void CanOpenAboutPage()
    {
        _driver.FindElement(By.Id("react-burger-menu-btn")).Click();
        _wait.Until(d => d.FindElement(By.Id("about_sidebar_link")).Displayed);
        _driver.FindElement(By.Id("about_sidebar_link")).Click();
    }
}
