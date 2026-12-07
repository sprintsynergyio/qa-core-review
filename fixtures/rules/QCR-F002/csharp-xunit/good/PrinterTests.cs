using Xunit;

namespace Shop.Tests;

public class PrinterTests
{
    [SkippableFact]
    public void PrintsTheReceipt()
    {
        Skip.IfNot(Printer.IsInstalled, "needs a printer");
        Assert.True(new Receipt("o-1").Print());
    }
}
