using System.Net;
using System.Net.Http.Json;
using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests.Api;

[TestClass]
public class PaymentApiTests
{
    private static HttpClient _http = null!;

    [ClassInitialize]
    public static void CreateClient(TestContext _)
    {
        _http = new HttpClient { BaseAddress = new Uri("https://api.example.test") };
    }

    [ClassCleanup]
    public static void DisposeClient() => _http.Dispose();

    [TestMethod]
    public async Task AuthorizesAPayment()
    {
        var response = await _http.PostAsJsonAsync("/payments", new { amount = 32.39m, card = "4111111111111111" });

        Assert.AreEqual(HttpStatusCode.Created, response.StatusCode);
        var payment = await response.Content.ReadFromJsonAsync<PaymentDto>();
        Assert.AreEqual("AUTHORIZED", payment!.Status);
        await _http.DeleteAsync($"/payments/{payment.Id}");
    }

    [TestMethod]
    public async Task DeclinesAnExpiredCard()
    {
        var response = await _http.PostAsJsonAsync("/payments", new { amount = 10m, card = "4000000000000069" });

        Assert.AreEqual(HttpStatusCode.PaymentRequired, response.StatusCode);
    }

    [TestMethod]
    public async Task CapturesAfterSettlement()
    {
        var created = await _http.PostAsJsonAsync("/payments", new { amount = 5m, card = "4111111111111111" });
        var payment = await created.Content.ReadFromJsonAsync<PaymentDto>();
        await Task.Delay(TimeSpan.FromSeconds(5));

        var captured = await _http.PostAsync($"/payments/{payment!.Id}/capture", null);
        Assert.IsTrue(captured.IsSuccessStatusCode);
    }

    [TestMethod]
    public async Task ListsPayments()
    {
        var response = await _http.GetAsync("/payments?limit=5");
        var payments = await response.Content.ReadFromJsonAsync<List<PaymentDto>>();
    }

    [TestMethod]
    public async Task RefundsReturnNoContent()
    {
        var response = await _http.PostAsync("/payments/p-1/refund", null);

        Assert.AreEqual(HttpStatusCode.NoContent, response.StatusCode);
    }

    [TestMethod]
    public async Task UnknownPaymentIsNotFound()
    {
        var response = await _http.GetAsync("/payments/missing");
        if (response.StatusCode != HttpStatusCode.NotFound)
        {
            Assert.Fail($"expected 404, got {(int)response.StatusCode}");
        }
    }
}
