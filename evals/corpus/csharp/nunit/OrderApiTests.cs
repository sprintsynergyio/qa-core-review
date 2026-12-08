using System.Net;
using System.Net.Http.Json;
using NUnit.Framework;

namespace Shop.Tests.Api;

[TestFixture]
public class OrderApiTests
{
    private HttpClient _client = null!;

    [OneTimeSetUp]
    public void CreateClient()
    {
        _client = new HttpClient { BaseAddress = new Uri("https://api.example.test") };
    }

    [OneTimeTearDown]
    public void DisposeClient()
    {
        _client.Dispose();
    }

    [Test]
    public async Task CreatesAnOrder()
    {
        var response = await _client.PostAsJsonAsync("/orders", new { sku = "backpack", quantity = 1 });

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var order = await response.Content.ReadFromJsonAsync<OrderDto>();
        Assert.That(order!.Status, Is.EqualTo("NEW"));

        await _client.DeleteAsync($"/orders/{order.Id}");
    }

    [Test]
    public async Task ListsOrdersWithPositiveTotals()
    {
        var orders = await _client.GetFromJsonAsync<List<OrderDto>>("/orders");

        foreach (var order in orders!)
        {
            Assert.That(order.Total, Is.GreaterThan(0m));
        }
    }

    [Test]
    public async Task RejectsAnEmptyOrder()
    {
        var response = await _client.PostAsJsonAsync("/orders", new { items = Array.Empty<object>() });

        Assert.That((int)response.StatusCode, Is.EqualTo(400));
    }

    [Test]
    public async Task OrderShowsUpAfterProcessing()
    {
        var created = await _client.PostAsJsonAsync("/orders", new { sku = "onesie", quantity = 2 });
        var order = await created.Content.ReadFromJsonAsync<OrderDto>();
        await Task.Delay(3000);

        var fetched = await _client.GetFromJsonAsync<OrderDto>($"/orders/{order!.Id}");
        Assert.That(fetched!.Status, Is.EqualTo("PROCESSED"));
    }

    [Test]
    public async Task UnknownOrderIsNotFound()
    {
        var response = await _client.GetAsync("/orders/does-not-exist");

        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.NotFound));
    }

    [Test]
    public async Task HealthEndpointResponds()
    {
        var response = await _client.GetAsync("/health");

        Assert.That(response.IsSuccessStatusCode, Is.True);
    }
}
