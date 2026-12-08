using FluentAssertions;
using Reqnroll;
using Xunit;

namespace Shop.Specs.Steps;

[Binding]
public class CartSteps
{
    private readonly List<string> _cart = new();
    private readonly ScenarioContext _scenario;

    public CartSteps(ScenarioContext scenario)
    {
        _scenario = scenario;
    }

    [Given("an empty cart")]
    public void GivenAnEmptyCart() => _cart.Clear();

    [When("I add {int} item(s)")]
    public async Task WhenIAddItems(int count)
    {
        for (var i = 0; i < count; i++) _cart.Add("item");
        await Task.CompletedTask;
    }

    [When(@"I add the (\w+)")]
    public void WhenIAddThe(string name) => _cart.Add(name);

    [Then(@"^the cart has (\d+) items?$")]
    public void ThenTheCartHas(int count)
    {
        _cart.Should().HaveCount(count);
    }

    [Then("the cart holds {string}")]
    public void ThenTheCartHolds(string name)
    {
        Assert.Contains(name, _cart);
    }

    [StepDefinition("the cart is checked")]
    public void TheCartIsChecked()
    {
        Console.WriteLine(_cart.Count);
    }

    [Then]
    public void Then_the_total_is_P0(int total)
    {
        _cart.Count.Should().Be(total);
    }

    [Then("the receipt is sent")]
    public void ThenTheReceiptIsSent()
    {
        _scenario.Pending();
    }
}
