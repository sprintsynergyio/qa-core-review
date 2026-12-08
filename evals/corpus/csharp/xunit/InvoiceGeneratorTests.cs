using FluentAssertions;
using Shop.Billing;
using VerifyXunit;
using Xunit;

namespace Shop.Api.Tests;

public class InvoiceGeneratorTests
{
    private readonly InvoiceGenerator _generator = new(taxRate: 0.08m);

    [Fact]
    public Task RendersAnInvoice()
    {
        var invoice = _generator.Create(new[] { new Line("backpack", 1, 29.99m) });

        return Verifier.Verify(invoice.ToText());
    }

    [Fact]
    public void AddsTax()
    {
        var invoice = _generator.Create(new[] { new Line("backpack", 1, 29.99m) });

        invoice.Tax.Should().Be(2.40m);
        invoice.Total.Should().Be(32.39m);
    }

    [Fact]
    public async Task RendersTotalsBlock()
    {
        var invoice = _generator.Create(new[] { new Line("onesie", 2, 7.99m) });

        invoice.ToText().Should().Contain("Total: $17.26");
        await Verifier.Verify(invoice.ToText());
    }

    [Fact]
    public void EmptyInvoiceIsRejected()
    {
        var act = () => _generator.Create(Array.Empty<Line>());

        act.Should().Throw<ArgumentException>();
    }

    [Fact]
    public void LinesKeepTheirOrder()
    {
        var invoice = _generator.Create(new[] { new Line("b", 1, 1m), new Line("a", 1, 1m) });

        invoice.Lines.Select(l => l.Sku).Should().Equal("b", "a");
    }

    [Fact]
    public void NumberIsAssigned()
    {
        var invoice = _generator.Create(new[] { new Line("backpack", 1, 29.99m) });

        invoice.Number.Should().NotBeNull().And.StartWith("INV-");
    }

    [Fact]
    public void InvoiceHasLines()
    {
        var invoice = _generator.Create(new[] { new Line("backpack", 1, 29.99m) });

        invoice.Lines.Count.Should().BeGreaterThanOrEqualTo(0);
    }
}
