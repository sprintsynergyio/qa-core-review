using FluentAssertions;
using OpenQA.Selenium;
using Reqnroll;
using Shop.Specs.Pages;

namespace Shop.Specs.StepDefinitions;

[Binding]
public class CartStepDefinitions
{
    private readonly CartPage _cart;

    public CartStepDefinitions(IWebDriver driver)
    {
        _cart = new CartPage(driver);
    }

    [When("I add {string} to the cart")]
    [Given("the cart holds {string}")]
    public void WhenIAddToTheCart(string product)
    {
        _cart.Add(product);
    }

    [When("I open the cart")]
    public void WhenIOpenTheCart()
    {
        _cart.Open();
    }

    [Then("the badge shows {int}")]
    public void ThenTheBadgeShows(int count)
    {
        _cart.BadgeCount().Should().Be(count);
    }

    [Then(@"^the cart lists (.+)$")]
    public void ThenTheCartLists(string product)
    {
        _cart.Items().Should().Contain(product);
    }

    [StepDefinition("the cart is shown")]
    public void TheCartIsShown()
    {
        _cart.Open();
    }

    [Then("the cart total is {decimal}")]
    public void ThenTheCartTotalIs(decimal total)
    {
        throw new PendingStepException();
    }
}
