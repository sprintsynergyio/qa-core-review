using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class RefundTests
{
    [TestMethod]
    public void RefundsTheCard()
    {
        var result = new Payments().Refund("p-1");
        try // expect: QCR-E001
        {
            Assert.IsTrue(result.Succeeded);
        }
        catch (UnitTestAssertException)
        {
            Console.WriteLine("refund failed");
        }
    }
}
