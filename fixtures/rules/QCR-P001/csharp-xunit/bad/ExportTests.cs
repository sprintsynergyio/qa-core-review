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
        await VerifyJson(json); // expect: QCR-P001
    }
}
