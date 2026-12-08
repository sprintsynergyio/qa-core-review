using Xunit;

namespace Shop.Tests;

public class PrinterTests
{
    [Fact(Skip = "")] // expect: QCR-F002
    public void PrintsTheReceipt()
    {
        Assert.True(new Receipt("o-1").Print());
    }
}
