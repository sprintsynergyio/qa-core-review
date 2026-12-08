using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class BalanceTests
{
    [TestMethod]
    public void StartsAtZero()
    {
        var account = new Bank().Open("ada");
        try
        {
            Assert.AreEqual(0m, account.Balance);
        }
        catch (Exception e)
        {
            throw new AssertFailedException("balance check failed for " + account.Owner, e);
        }
    }
}
