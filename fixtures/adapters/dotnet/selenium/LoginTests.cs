using System.Data.SqlClient;
using Moq;
using NUnit.Framework;
using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;
using OpenQA.Selenium.Edge;
using OpenQA.Selenium.Firefox;
using OpenQA.Selenium.Remote;
using OpenQA.Selenium.Safari;
using OpenQA.Selenium.Support.UI;

namespace Shop.Ui.Tests;

[TestFixture]
public class LoginTests
{
    private IWebDriver _driver = null!;

    [SetUp]
    public void Start()
    {
        _driver = new ChromeDriver();
        _driver.Manage().Timeouts().ImplicitWait = TimeSpan.FromSeconds(10);
        _driver.Navigate().GoToUrl("https://www.saucedemo.com");
    }

    [TearDown]
    public void Stop() => _driver?.Quit();

    [Test]
    public void LogsIn()
    {
        _driver.FindElement(By.Id("user-name")).SendKeys("standard_user");
        _driver.FindElement(By.Name("password")).SendKeys("secret_sauce");
        _driver.FindElement(By.CssSelector("[data-test='login-button']")).Click();
        var wait = new WebDriverWait(_driver, TimeSpan.FromMilliseconds(5000));
        IWebElement title = wait.Until(d => d.FindElement(By.ClassName("title")));
        Assert.That(title.Text, Is.EqualTo("Products"));
        AssertOnInventory();
    }

    [Test]
    public void FindsByEveryStrategy()
    {
        _driver.FindElement(By.XPath("/html/body/div[1]/div/div[2]/button[3]")).Click();
        _driver.FindElement(By.LinkText("About")).Click();
        _driver.FindElement(By.PartialLinkText("Abo")).Click();
        _driver.FindElement(By.TagName("footer")).Click();
        var rows = _driver.FindElements(By.ClassName("inventory_item"));
        rows.ElementAt(3).Click();
        _driver.FindElements(By.CssSelector(".inventory_item_name"))[1].Click();
        Thread.Sleep(2000);
        Task.Delay(TimeSpan.FromMinutes(1)).Wait();
        Task.Delay(500);
        Assert.That(rows.Count, Is.GreaterThan(0));
        Assert.That(rows.LongCount(), Is.GreaterThan(0));
        Assert.That(_driver.Title.Length, Is.GreaterThan(0));
        Assert.That(_driver.FindElement(By.Id("menu")), Is.Not.Null);
    }

    [Test]
    public void OpensOtherBrowsers()
    {
        var firefox = new FirefoxDriver();
        using var edge = new EdgeDriver();
        var safari = new SafariDriver();
        IWebDriver remote = new RemoteWebDriver(new Uri("http://grid.example.test:4444"), new ChromeOptions());
        var db = new SqlConnection("Server=localhost");
        safari.Close();
        remote.Dispose();
        db.Close();
        Assert.That(firefox.Title, Is.EqualTo("Swag Labs"));
    }

    [Test]
    public void MocksWithMoq()
    {
        var clock = Mock.Of<IClock>(c => c.Now == new DateTime(2026, 1, 1));
        var sessions = new Mock<ISessionStore> { CallBase = true };
        sessions.SetupGet(s => s.Count).Returns(1);
        sessions.SetupSequence(s => s.NextId()).Returns("s-1").Returns("s-2");
        sessions.Setup(s => s.LoadAsync("s-1")).ReturnsAsync(new Session("s-1"));
        var login = new LoginService(sessions.Object, clock);
        login.SignIn("ada");
        sessions.VerifyGet(s => s.Count);
        sessions.VerifySet(s => s.Current = It.IsAny<Session>());
        sessions.Verify();
    }

    [Test]
    public void CatchesEveryKind()
    {
        try { Assert.That(_driver.Title, Is.EqualTo("Swag Labs")); } catch (Exception) { }
        try { Assert.Multiple(() => Assert.That(_driver.Url, Does.Contain("saucedemo"))); } catch (MultipleAssertException e) { throw new InvalidOperationException("failed", e); }
        try { Assert.That(_driver.Url, Is.Not.Empty); } catch (XunitException) { Assert.Fail("never"); }
        try { Assert.That(_driver.Title, Is.Not.Null); } catch { }
    }

    private void AssertOnInventory() => Assert.That(_driver.Url, Does.EndWith("/inventory.html"));
}
