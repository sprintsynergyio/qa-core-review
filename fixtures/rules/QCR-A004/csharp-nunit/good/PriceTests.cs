using NUnit.Framework;

namespace Shop.Tests;

public class PriceTests
{
    [Test]
    public void AllPricesArePositive()
    {
        var items = new Catalog().Items();
        Assert.That(items, Is.Not.Empty);
        foreach (var item in items)
        {
            Assert.That(item.Price, Is.GreaterThan(0m));
        }
    }
}
