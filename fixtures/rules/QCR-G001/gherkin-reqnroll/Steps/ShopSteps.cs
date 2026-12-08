using NUnit.Framework;
using OpenQA.Selenium;
using Reqnroll;

namespace Shop.Specs;

[Binding]
public class ShopSteps
{
    private readonly IWebDriver _driver;

    public ShopSteps(IWebDriver driver)
    {
        _driver = driver;
    }

    [Given("I am on the shop")]
    public void GivenIAmOnTheShop()
    {
        _driver.Navigate().GoToUrl("https://www.saucedemo.com/");
    }

    [When("I log in as {string}")]
    public void WhenILogInAs(string user)
    {
        _driver.FindElement(By.Id("user-name")).SendKeys(user);
        _driver.FindElement(By.Id("login-button")).Click();
    }

    [When(@"I add ""(.*)"" to the cart")]
    public void WhenIAddToTheCart(string name)
    {
        _driver.FindElement(By.Id("add-to-cart-" + name)).Click();
    }

    [When("I open the cart")]
    public void WhenIOpenTheCart()
    {
        _driver.FindElement(By.ClassName("shopping_cart_link")).Click();
    }

    [Then("the badge shows {int}")]
    public void ThenTheBadgeShows(int count)
    {
        Assert.That(_driver.FindElement(By.ClassName("shopping_cart_badge")).Text, Is.EqualTo(count.ToString()));
    }

    [Then("I see the error {string}")]
    public void ThenISeeTheError(string message)
    {
        Assert.That(_driver.FindElement(By.CssSelector("[data-test='error']")).Text, Is.EqualTo(message));
    }

    [Then(@"the cart lists ""(.*)""")]
    public void ThenTheCartLists(string name)
    {
        StringAssert.Contains(name, _driver.FindElement(By.ClassName("cart_list")).Text);
    }

    [Then("the products are listed")]
    public void ThenTheProductsAreListed()
    {
        Console.WriteLine(_driver.FindElements(By.ClassName("inventory_item")).Count);
    }

    [Then("the order is confirmed")]
    public void ThenTheOrderIsConfirmed()
    {
        throw new PendingStepException();
    }
}
