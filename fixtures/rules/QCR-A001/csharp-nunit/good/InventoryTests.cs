using NUnit.Framework;

namespace Shop.Tests;

public class InventoryTests
{
    private readonly Inventory _inventory = new();

    [TestCase(1)]
    [TestCase(2)]
    public void Reserves(int count)
    {
        _inventory.Reserve("backpack", count);
        Assert.That(_inventory.Reserved("backpack"), Is.EqualTo(count));
    }
}
