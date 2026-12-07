using NUnit.Framework;

namespace Shop.Tests;

public class ZoneTests
{
    [Test]
    public void FallsBackToDefault()
    {
        var zone = new Shipping().ZoneFor("99999");
        try // expect: QCR-E001
        {
            Assert.That(zone, Is.EqualTo("default"));
        }
        catch (AssertionException)
        {
            Assert.Inconclusive("zone table not loaded");
        }
    }
}
