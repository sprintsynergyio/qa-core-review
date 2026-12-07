using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class BackTests
{
    [TestMethod] // expect: QCR-F002
    [Ignore]
    public void BackHomeResetsTheCart()
    {
        Assert.IsFalse(new Cart().Reset().HasItems);
    }
}
