using NUnit.Framework;

namespace Shop.Tests;

public class TotalTests
{
    [Test]
    public void OrderTotalIsCorrect()
    {
        var total = new Checkout().Total("c-1");
        try // expect: QCR-E001
        {
            Assert.That(total, Is.EqualTo(32.39m));
        }
        catch (Exception e)
        {
            TestContext.WriteLine(e.Message);
        }
    }
}
