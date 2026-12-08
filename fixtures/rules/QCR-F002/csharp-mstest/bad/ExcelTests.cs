using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace Shop.Tests;

[TestClass]
public class ExcelTests
{
    [TestMethod] // expect: QCR-F002
    [Ignore("the Excel library is not licensed on CI")]
    public void ExportsToExcel()
    {
        Assert.IsTrue(new Report().ToExcel().EndsWith(".xlsx"));
    }
}
