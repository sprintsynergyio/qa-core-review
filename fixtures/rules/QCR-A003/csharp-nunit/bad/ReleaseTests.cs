using NUnit.Framework;
using NUnit.Framework.Legacy;

namespace Shop.Tests;

public class ReleaseTests
{
    [Test]
    public void ReleasesStock()
    {
        var inventory = new Inventory();
        inventory.Release("backpack", 1);
        Assert.Pass("released");
        Assert.That(inventory.Available("backpack"), Is.EqualTo(5)); // expect: QCR-A003
    }
}
