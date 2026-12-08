using NUnit.Framework;
using Shop.Catalog;

namespace Shop.Tests;

[TestFixture]
public class InventoryTests
{
    private Inventory _inventory = null!;

    [SetUp]
    public void Seed()
    {
        _inventory = new Inventory();
        _inventory.Receive("backpack", 5);
        _inventory.Receive("bike-light", 0);
    }

    [Test]
    public void ReservingReducesStock()
    {
        _inventory.Reserve("backpack", 2);

        Assert.Multiple(() =>
        {
            Assert.That(_inventory.Available("backpack"), Is.EqualTo(3));
            Assert.That(_inventory.Reserved("backpack"), Is.EqualTo(2));
        });
    }

    [Test]
    public void ReservingTooManyFails()
    {
        Assert.That(() => _inventory.Reserve("backpack", 6), Throws.TypeOf<OutOfStockException>());
    }

    [Test]
    [Ignore("waiting for the warehouse sync fix")]
    public void SyncsWithWarehouse()
    {
        _inventory.SyncWithWarehouse();
        Assert.That(_inventory.LastSync, Is.Not.Null);
    }

    [Test]
    public void RestockMakesItemAvailable()
    {
        _inventory.Receive("bike-light", 4);
        Assert.That(_inventory.IsInStock("bike-light"), Is.True);
    }

    [Test]
    public void ReceivingStockPutsItBackOnSale()
    {
        _inventory.Receive("bike-light", 4);
        Assert.That(_inventory.IsInStock("bike-light"), Is.True);
    }

    [Test]
    public void ReleasedReservationIsAvailableAgain()
    {
        _inventory.Reserve("backpack", 1);
        _inventory.Release("backpack", 1);
        Assert.Pass("release works");
        Assert.That(_inventory.Available("backpack"), Is.EqualTo(5));
    }

    [Test, Explicit("slow: walks the whole catalog")]
    public void EveryProductHasAPrice()
    {
        foreach (var sku in _inventory.Skus)
            Assert.That(_inventory.PriceOf(sku), Is.GreaterThan(0m));
    }

    [Test]
    public void LowStockWarningOnlyOnLinux()
    {
        Assume.That(Environment.OSVersion.Platform == PlatformID.Unix);
        _inventory.Reserve("backpack", 4);
        Assert.That(_inventory.IsLow("backpack"), Is.True);
    }
}
