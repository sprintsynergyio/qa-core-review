using FluentAssertions;
using VerifyXunit;
using Xunit;

namespace Shop.Tests;

public class ReceiptTests
{
    [Fact]
    public async Task RendersTheReceipt()
    {
        var receipt = new Receipt("o-1");
        receipt.Lines().Should().HaveCount(2);
        await Verify(receipt.Lines());
    }
}
