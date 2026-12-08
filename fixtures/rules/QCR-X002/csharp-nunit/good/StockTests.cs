// qa-core-review-disable QCR-F002 -- the warehouse sandbox is down until the next release
using NUnit.Framework;

namespace Shop.Tests;

public class StockTests
{
    [Test, Ignore("waiting for the warehouse sync")]
    public void SyncsWithWarehouse()
    {
        Assert.That(new Inventory().Sync(), Is.True);
    }
}
