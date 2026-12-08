using NUnit.Framework;

namespace Shop.Tests;

public class TotalTests
{
    [Test]
    public void OrderTotalIsCorrect()
    {
        var total = new Checkout().Total("c-1");
        Assert.That(total, Is.EqualTo(32.39m));
    }
}
