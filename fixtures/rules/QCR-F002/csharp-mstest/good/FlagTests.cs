using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class FlagTests
{
    [TestMethod]
    public void RemoteFlagsWin()
    {
        var flags = Flags.Load();
        if (!flags.RemoteAvailable) Assert.Inconclusive("needs the flag service");
        Assert.IsTrue(flags.Get("new-checkout"));
    }
}
