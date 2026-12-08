using NUnit.Framework;
using NUnit.Framework.Legacy;

namespace Shop.Tests;

public class ButtonTests
{
    [Test]
    public void ShowsCheckout()
    {
        using var driver = new OpenQA.Selenium.Chrome.ChromeDriver();
        driver.Navigate().GoToUrl("https://www.saucedemo.com/cart.html");
        Assert.IsNotNull(driver.FindElement(OpenQA.Selenium.By.Id("checkout"))); // expect: QCR-A003
    }
}
