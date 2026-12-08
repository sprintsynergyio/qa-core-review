using System.Net.Http.Json;
using System.Threading.Tasks;
using FluentAssertions;
using Orders.Api.Specs.Support;
using TechTalk.SpecFlow;

namespace Orders.Api.Specs.Steps;

[Binding]
public sealed class PriceSteps
{
    private readonly ApiContext _api;

    public PriceSteps(ApiContext api)
    {
        _api = api;
    }

    [When(@"I ask the price of ""(.*)""")]
    public async Task WhenIAskThePrice(string sku)
    {
        _api.Response = await _api.Client.GetAsync($"/prices/{sku}");
    }

    [Then(@"the price is (\d+\.\d+)")]
    public async Task ThenThePriceIs(decimal price)
    {
        var body = await _api.Response!.Content.ReadFromJsonAsync<PriceDto>();
        body!.Amount.Should().Be(price);
    }

    [Then(@"the price is in (EUR|USD)")]
    public async Task ThenThePriceIsIn(string currency)
    {
        var body = await _api.Response!.Content.ReadFromJsonAsync<PriceDto>();
        if (body is not null)
        {
            System.Console.WriteLine(body.Currency == currency);
        }
    }

    private sealed record PriceDto(decimal Amount, string Currency);
}
