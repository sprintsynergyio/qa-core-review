using NSubstitute;
using Xunit;

namespace Shop.Tests;

public class HealthTests
{
    [Fact] // expect: QCR-A001
    public async Task HealthEndpointAnswers()
    {
        using var client = new HttpClient { BaseAddress = new Uri("https://api.example.test") };
        var response = await client.GetAsync("/health");
        var body = await response.Content.ReadAsStringAsync();
    }
}
