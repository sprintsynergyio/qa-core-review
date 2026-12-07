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
        await Verify(receipt.Lines()); // expect: QCR-P001
    }
}
