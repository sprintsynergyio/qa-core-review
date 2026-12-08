using NUnit.Framework;

namespace Shop.Tests;

public class ZoneTests
{
    [Test]
    public void FallsBackToDefault()
    {
        var zone = new Shipping().ZoneFor("99999");
        try
        {
            Assert.That(zone, Is.EqualTo("default"));
        }
        catch (AssertionException)
        {
            TestContext.WriteLine("zone table: " + zone);
            throw;
        }
    }
}
