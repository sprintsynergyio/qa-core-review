using NSubstitute;
using Xunit;

namespace Shop.Tests;

public class HealthTests
{
    [Fact]
    public async Task HealthEndpointAnswers()
    {
        using var client = new HttpClient { BaseAddress = new Uri("https://api.example.test") };
        var response = await client.GetAsync("/health");
        response.EnsureSuccessStatusCode();
    }
}
