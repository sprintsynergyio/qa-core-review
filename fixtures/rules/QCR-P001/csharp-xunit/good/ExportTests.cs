using FluentAssertions;
using VerifyXunit;
using Xunit;

namespace Shop.Tests;

public class ExportTests
{
    [Fact]
    public async Task ExportsJson()
    {
        var json = new Report().ToJson();
        json.Should().Contain("\"sku\"");
        await VerifyJson(json);
    }
}
