using NUnit.Framework;

namespace Shop.Tests;

public class PriceTests
{
    [Test]
    public void AllPricesArePositive()
    {
        foreach (var item in new Catalog().Items())
        {
            Assert.That(item.Price, Is.GreaterThan(0m)); // expect: QCR-A004
        }
    }
}
