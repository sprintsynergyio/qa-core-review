using NUnit.Framework;

namespace Shop.Tests;

public class InventoryTests
{
    private readonly Inventory _inventory = new();

    [TestCase(1)] // expect: QCR-A001
    [TestCase(2)]
    public void Reserves(int count)
    {
        _inventory.Reserve("backpack", count);
    }
}
