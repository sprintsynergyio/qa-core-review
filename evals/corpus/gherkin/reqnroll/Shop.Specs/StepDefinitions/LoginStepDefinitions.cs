using FluentAssertions;
using NUnit.Framework;
using OpenQA.Selenium;
using Reqnroll;
using Shop.Specs.Pages;

namespace Shop.Specs.StepDefinitions;

[Binding]
public class LoginStepDefinitions
{
    private readonly IWebDriver _driver;
    private readonly LoginPage _login;

    public LoginStepDefinitions(IWebDriver driver)
    {
        _driver = driver;
        _login = new LoginPage(driver);
    }

    [Given("I am on the login page")]
    public void GivenIAmOnTheLoginPage()
    {
        _login.Open();
    }

    [Given("I am signed in as {word}")]
    public void GivenIAmSignedInAs(string user)
    {
        _login.Open();
        _login.SignIn(user);
    }

    [When("I sign in as {string}")]
    public void WhenISignInAs(string user)
    {
        _login.SignIn(user);
    }

    [When(@"I sign in as ""(.*)"" with the password ""(.*)""")]
    public void WhenISignInWithPassword(string user, string password)
    {
        _login.SignIn(user, password);
    }

    [Then("I see the products")]
    public void ThenISeeTheProducts()
    {
        _login.ShouldShowInventory();
    }

    [Then(@"the error says ""(.*)""")]
    public void ThenTheErrorSays(string message)
    {
        Assert.That(_login.Error, Is.EqualTo(message));
    }

    [Then("the page title is shown")]
    public void ThenThePageTitleIsShown()
    {
        var title = _driver.Title;
        Console.WriteLine($"title: {title}");
    }
}
