using NUnit.Framework;
using OpenQA.Selenium;
using OpenQA.Selenium.Support.UI;

namespace Shop.Tests.Ui
{
    [TestFixture]
    [Category("ui")]
    public class MenuUiTests : BaseUiTest
    {
        private WebDriverWait Wait => new(Driver, TimeSpan.FromSeconds(5));

        [Test]
        public void StandardUserLandsOnInventory()
        {
            LogInAs("standard_user");

            AssertOnInventory();
        }

        [Test]
        [Retry(2)]
        public void MenuOpensAndCloses()
        {
            LogInAs("standard_user");
            Driver.FindElement(By.Id("react-burger-menu-btn")).Click();
            Wait.Until(d => d.FindElement(By.Id("logout_sidebar_link")).Displayed);

            Driver.FindElement(By.Id("react-burger-cross-btn")).Click();

            Assert.That(Wait.Until(d => !d.FindElement(By.ClassName("bm-menu-wrap")).Displayed), Is.True);
        }

        [Test]
        public void LockedUserCannotLogIn([Values("locked_out_user")] string user)
        {
            LogInAs(user);

            var error = Driver.FindElement(By.CssSelector("h3[data-test='error']"));
            Assert.Multiple(() =>
            {
                Assert.That(error.Displayed, Is.True);
                Assert.That(error.Text, Does.Contain("locked out"));
            });
        }

        [Test]
        public void LogoutLinkIsPresent()
        {
            LogInAs("standard_user");
            Driver.FindElement(By.Id("react-burger-menu-btn")).Click();

            var links = Driver.FindElements(By.CssSelector(".bm-item-list a"));
            Assert.That(links.Count, Is.GreaterThan(0));
            Assert.That(links[2].Text, Is.EqualTo("Logout"));
        }

        [Test]
        public void ResetStateClearsBadge()
        {
            LogInAs("standard_user");
            Driver.FindElement(By.Id("add-to-cart-sauce-labs-backpack")).Click();
            Driver.FindElement(By.Id("react-burger-menu-btn")).Click();
            Thread.Sleep(TimeSpan.FromMilliseconds(750));
            Driver.FindElement(By.Id("reset_sidebar_link")).Click();

            Assert.That(Driver.FindElements(By.ClassName("shopping_cart_badge")), Is.Empty);
        }

        [Test]
        public void AboutPageOpens()
        {
            LogInAs("standard_user");
            Driver.FindElement(By.Id("react-burger-menu-btn")).Click();
            Driver.FindElement(By.Id("about_sidebar_link")).Click();

            Assert.That(Driver.Url, Does.StartWith("https://"));
            Assert.That(Driver.FindElement(By.TagName("body")), Is.Not.Null);
        }
    }
}
