using NUnit.Framework;

namespace Shop.Tests;

public class ExportTests
{
    [Test]
    public void ExportsCsv()
    {
        Assume.That(Environment.GetEnvironmentVariable("EXPORT_ENABLED"), Is.EqualTo("1"));
        Assert.That(new Report().ToCsv(), Does.StartWith("sku,"));
    }
}
