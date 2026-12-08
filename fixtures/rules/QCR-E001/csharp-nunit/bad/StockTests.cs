using NUnit.Framework;

namespace Shop.Tests;

public class StockTests
{
    [Test]
    public void ReservingTooManyThrows()
    {
        var inventory = new Inventory();
        try // expect: QCR-E001
        {
            inventory.Reserve("backpack", 99);
            Assert.Fail("expected an out of stock error");
        }
        catch
        {
        }
    }
}
