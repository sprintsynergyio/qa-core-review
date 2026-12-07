using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class BackTests
{
    [TestMethod]
    public void BackHomeResetsTheCart()
    {
        Assert.IsFalse(new Cart().Reset().HasItems);
    }
}
