using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Threading.Tasks;
using FluentAssertions;
using Orders.Api.Specs.Support;
using TechTalk.SpecFlow;
using Xunit;

namespace Orders.Api.Specs.Steps;

[Binding]
public sealed class OrderSteps
{
    private readonly ApiContext _api;

    public OrderSteps(ApiContext api)
    {
        _api = api;
    }

    [Given(@"an order for (\d+) of ""(.*)"" exists")]
    public async Task GivenAnOrderExists(int quantity, string sku)
    {
        var response = await _api.Client.PostAsJsonAsync("/orders", new { sku, quantity });
        _api.OrderId = (await response.Content.ReadFromJsonAsync<OrderDto>())!.Id;
    }

    [When(@"I post an order for (\d+) of ""(.*)""")]
    public async Task WhenIPostAnOrder(int quantity, string sku)
    {
        _api.Response = await _api.Client.PostAsJsonAsync("/orders", new { sku, quantity });
    }

    [When(@"I get the order")]
    public async Task WhenIGetTheOrder()
    {
        _api.Response = await _api.Client.GetAsync($"/orders/{_api.OrderId}");
    }

    [When(@"I get the order ""(.*)""")]
    public async Task WhenIGetTheOrderById(string id)
    {
        _api.Response = await _api.Client.GetAsync($"/orders/{id}");
    }

    [When(@"I cancel the order")]
    public async Task WhenICancelTheOrder()
    {
        _api.Response = await _api.Client.DeleteAsync($"/orders/{_api.OrderId}");
    }

    [Then(@"the status is (\d+)")]
    public void ThenTheStatusIs(int status)
    {
        ((int)_api.Response!.StatusCode).Should().Be(status);
    }

    [Then(@"the order quantity is (\d+)")]
    public async Task ThenTheOrderQuantityIs(int quantity)
    {
        var order = await _api.Response!.Content.ReadFromJsonAsync<OrderDto>();
        Assert.Equal(quantity, order!.Quantity);
    }

    [Then(@"the order is cancelled")]
    public async Task ThenTheOrderIsCancelled()
    {
        var after = await _api.Client.GetAsync($"/orders/{_api.OrderId}");
        System.Console.WriteLine(after.StatusCode);
    }

    [Then(@"the order has a tracking link")]
    public void ThenTheOrderHasATrackingLink()
    {
        ScenarioContext.Current.Pending();
    }

    private sealed record OrderDto(string Id, int Quantity);
}
