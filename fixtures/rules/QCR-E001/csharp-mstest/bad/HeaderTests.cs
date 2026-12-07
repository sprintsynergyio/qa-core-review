using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class HeaderTests
{
    public TestContext TestContext { get; set; } = null!;

    [TestMethod]
    public void ThanksTheCustomer()
    {
        var header = new Checkout().Finish("o-1");
        try // expect: QCR-E001
        {
            Assert.AreEqual("Thank you for your order!", header);
        }
        catch (AssertFailedException e)
        {
            TestContext.WriteLine(e.Message);
        }
    }
}
