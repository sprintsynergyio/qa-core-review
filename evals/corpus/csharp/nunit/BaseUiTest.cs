using NUnit.Framework;
using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;

namespace Shop.Tests.Ui
{
    public abstract class BaseUiTest
    {
        protected IWebDriver Driver = null!;

        [SetUp]
        public void OpenBrowser()
        {
            var options = new ChromeOptions();
            options.AddArgument("--headless=new");
            Driver = new ChromeDriver(options);
            Driver.Navigate().GoToUrl("https://www.saucedemo.com");
        }

        [TearDown]
        public void CloseBrowser()
        {
            Driver?.Quit();
            Driver?.Dispose();
        }

        protected void LogInAs(string user)
        {
            Driver.FindElement(By.Id("user-name")).SendKeys(user);
            Driver.FindElement(By.Id("password")).SendKeys("secret_sauce");
            Driver.FindElement(By.Id("login-button")).Click();
        }

        protected void AssertOnInventory()
        {
            Assert.That(Driver.Url, Does.EndWith("/inventory.html"));
        }
    }
}
