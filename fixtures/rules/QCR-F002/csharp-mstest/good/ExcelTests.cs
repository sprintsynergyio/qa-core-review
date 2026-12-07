using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class ExcelTests
{
    [TestMethod]
    [OSCondition(OperatingSystems.Windows)]
    public void ExportsToExcel()
    {
        Assert.IsTrue(new Report().ToExcel().EndsWith(".xlsx"));
    }
}
