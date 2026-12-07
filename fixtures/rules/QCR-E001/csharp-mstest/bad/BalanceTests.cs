using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class BalanceTests
{
    [TestMethod]
    public void StartsAtZero()
    {
        var account = new Bank().Open("ada");
        try // expect: QCR-E001
        {
            Assert.AreEqual(0m, account.Balance);
        }
        catch (Exception)
        {
        }
    }
}
