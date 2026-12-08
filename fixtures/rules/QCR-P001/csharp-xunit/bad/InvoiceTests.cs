using FluentAssertions;
using VerifyXunit;
using Xunit;

namespace Shop.Tests;

public class InvoiceTests
{
    [Fact]
    public Task RendersTheInvoice()
    {
        var invoice = new Invoice(0.08m).Add(29.99m);
        return Verifier.Verify(invoice.ToText()); // expect: QCR-P001
    }
}
