using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class HeaderTests
{
    [TestMethod]
    public void ThanksTheCustomer()
    {
        var header = new Checkout().Finish("o-1");
        Assert.AreEqual("Thank you for your order!", header);
    }
}
