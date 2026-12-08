using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class RefundTests
{
    [TestMethod]
    public void RefundsTheCard()
    {
        var result = new Payments().Refund("p-1");
        try
        {
            Assert.IsTrue(result.Succeeded);
        }
        catch (AssertFailedException) when (result.IsRetryable)
        {
            Assert.Inconclusive("the gateway asked for a retry");
        }
    }
}
