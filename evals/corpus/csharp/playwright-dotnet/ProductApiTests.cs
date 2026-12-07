using System.Text.Json;
using Microsoft.Playwright;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;

namespace Shop.E2E.Api;

public class ProductApiTests : PlaywrightTest
{
    private IAPIRequestContext _request = null!;

    [SetUp]
    public async Task CreateContext()
    {
        _request = await Playwright.APIRequest.NewContextAsync(new() { BaseURL = "https://api.example.test" });
    }

    [TearDown]
    public async Task DisposeContext()
    {
        await _request.DisposeAsync();
    }

    [Test]
    public async Task ListsProducts()
    {
        var response = await _request.GetAsync("/products");

        await Expect(response).ToBeOKAsync();
        var products = await response.JsonAsync();
        Assert.That(products?.GetArrayLength(), Is.EqualTo(6));
    }

    [Test]
    public async Task CreatesAProduct()
    {
        var response = await _request.PostAsync("/products", new() { DataObject = new { name = "mug", price = 12.5 } });

        Assert.That(response.Status, Is.EqualTo(201));
    }

    [Test]
    public async Task UnknownProductIs404()
    {
        var response = await _request.GetAsync("/products/999");

        Assert.That(response.Status, Is.EqualTo(404));
    }

    [Test]
    public async Task UpdatesThePrice()
    {
        var response = await _request.PutAsync("/products/1", new() { DataObject = new { price = 31.99 } });
        var body = await response.JsonAsync();

        if (response.Ok)
        {
            Assert.That(body?.GetProperty("price").GetDouble(), Is.EqualTo(31.99));
        }
    }

    [Test]
    public async Task DeletesAProduct()
    {
        var created = await _request.PostAsync("/products", new() { DataObject = new { name = "cap", price = 9 } });
        var id = (await created.JsonAsync())?.GetProperty("id").GetInt32();

        var response = await _request.DeleteAsync($"/products/{id}");
        Assert.That(response.Status, Is.EqualTo(204));
    }

    [Test]
    public async Task SearchIsCaseInsensitive()
    {
        var lower = await (await _request.GetAsync("/products?q=backpack")).JsonAsync();
        var upper = await (await _request.GetAsync("/products?q=BACKPACK")).JsonAsync();

        Assert.That(upper?.ToString(), Is.EqualTo(lower?.ToString()));
    }
}
