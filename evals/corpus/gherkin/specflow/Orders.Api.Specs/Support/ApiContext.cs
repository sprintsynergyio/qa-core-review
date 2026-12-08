using System.Net.Http;

namespace Orders.Api.Specs.Support;

public class ApiContext
{
    public HttpClient Client { get; } = new() { BaseAddress = new System.Uri("https://api.example.test") };
    public HttpResponseMessage? Response { get; set; }
    public string? OrderId { get; set; }
}
