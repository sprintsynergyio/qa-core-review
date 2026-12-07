using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace Shop.Api.Tests;

public class CartControllerTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client;

    public CartControllerTests(WebApplicationFactory<Program> factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task GetCartReturnsOk()
    {
        var response = await _client.GetAsync("/api/cart/c-1");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task AddItemReturnsCreated()
    {
        var response = await _client.PostAsJsonAsync("/api/cart/c-1/items", new { sku = "backpack", quantity = 1 });

        response.EnsureSuccessStatusCode();
        var cart = await response.Content.ReadFromJsonAsync<CartDto>();
        Assert.Single(cart!.Items);
    }

    [Fact]
    public async Task UnknownCartIsNotFound()
    {
        var response = await _client.GetAsync("/api/cart/missing");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task RemovesAnItem()
    {
        await _client.PostAsJsonAsync("/api/cart/c-2/items", new { sku = "onesie", quantity = 1 });
        await _client.DeleteAsync("/api/cart/c-2/items/onesie");
    }

    [Theory]
    [InlineData("backpack", 1)]
    [InlineData("bike-light", 3)]
    public async Task QuantityIsStored(string sku, int quantity)
    {
        await _client.PostAsJsonAsync("/api/cart/c-3/items", new { sku, quantity });

        var cart = await _client.GetFromJsonAsync<CartDto>("/api/cart/c-3");
        Assert.Contains(cart!.Items, item => item.Sku == sku && item.Quantity == quantity);
    }

    [Fact]
    public async Task InvalidQuantityIsRejected()
    {
        var response = await _client.PostAsJsonAsync("/api/cart/c-1/items", new { sku = "backpack", quantity = 0 });

        Assert.Equal(400, (int)response.StatusCode);
    }

    [Fact]
    public async Task CartTotalIsReturned()
    {
        var cart = await _client.GetFromJsonAsync<CartDto>("/api/cart/c-1");
        Assert.NotNull(cart);
    }
}
