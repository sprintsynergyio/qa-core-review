using NUnit.Framework;
using OpenQA.Selenium;
using Reqnroll;

namespace Shop.Specs.StepDefinitions;

[Binding]
public class CheckoutStepDefinitions
{
    private readonly IWebDriver _driver;
    private readonly ScenarioContext _scenario;

    public CheckoutStepDefinitions(IWebDriver driver, ScenarioContext scenario)
    {
        _driver = driver;
        _scenario = scenario;
    }

    [When(@"I check out as ""(.*)"" ""(.*)"" ""(.*)""")]
    public async Task WhenICheckOutAs(string first, string last, string postalCode)
    {
        _driver.FindElement(By.ClassName("shopping_cart_link")).Click();
        _driver.FindElement(By.Id("checkout")).Click();
        _driver.FindElement(By.Id("first-name")).SendKeys(first);
        _driver.FindElement(By.Id("last-name")).SendKeys(last);
        _driver.FindElement(By.Id("postal-code")).SendKeys(postalCode);
        _driver.FindElement(By.Id("continue")).Click();
        await Task.CompletedTask;
    }

    [When("I finish the order")]
    public void WhenIFinishTheOrder()
    {
        _driver.FindElement(By.Id("finish")).Click();
    }

    [Then("the order is confirmed")]
    public void ThenTheOrderIsConfirmed()
    {
        Assert.That(_driver.FindElement(By.ClassName("complete-header")).Text, Is.EqualTo("Thank you for your order!"));
    }

    [Then(@"checkout stops with ""(.*)""")]
    public void ThenCheckoutStopsWith(string message)
    {
        StringAssert.Contains(message, _driver.FindElement(By.CssSelector("[data-test='error']")).Text);
    }

    [Then("the invoice is sent")]
    public void ThenTheInvoiceIsSent()
    {
        _scenario.Pending();
    }
}
