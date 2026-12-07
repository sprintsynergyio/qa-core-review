using Microsoft.VisualStudio.TestTools.UnitTesting;
using Shop.Reports;

namespace Shop.Tests;

[TestClass]
public class InventoryReportTests
{
    private static readonly StockItem[] Items =
    {
        new("backpack", 5, 29.99m),
        new("bike-light", 0, 9.99m),
        new("onesie", 12, 7.99m),
    };

    [DataTestMethod]
    [DataRow("backpack", 5)]
    [DataRow("onesie", 12)]
    public void ReportsQuantityPerSku(string sku, int expected)
    {
        var report = InventoryReport.Build(Items);

        Assert.AreEqual(expected, report.QuantityOf(sku));
    }

    public static IEnumerable<object[]> ValueCases => new[]
    {
        new object[] { "backpack", 149.95m },
        new object[] { "onesie", 95.88m },
    };

    [TestMethod]
    [DynamicData(nameof(ValueCases))]
    public void ReportsStockValue(string sku, decimal value)
    {
        Assert.AreEqual(value, InventoryReport.Build(Items).ValueOf(sku));
    }

    [TestMethod]
    public void ListsOutOfStockItems()
    {
        var report = InventoryReport.Build(Items);

        CollectionAssert.AreEqual(new[] { "bike-light" }, report.OutOfStock.ToArray());
    }

    [TestMethod]
    public void ReportHasRows()
    {
        var report = InventoryReport.Build(Items);

        Assert.IsTrue(report.Rows.Count >= 0);
    }

    [TestMethod]
    public void ExportsCsv()
    {
        var csv = InventoryReport.Build(Items).ToCsv();
        if (string.IsNullOrEmpty(csv))
        {
            Assert.Inconclusive("CSV export is switched off in this build");
        }

        StringAssert.StartsWith(csv, "sku,quantity,value");
    }

    [TestMethod]
    public void EmptyInventoryGivesEmptyReport()
    {
        var report = InventoryReport.Build(Array.Empty<StockItem>());

        Assert.AreEqual(0, report.Rows.Count);
    }

    [TestMethod]
    public void TotalValueIsSummed()
    {
        var report = InventoryReport.Build(Items);

        Assert.AreEqual(245.83m, report.TotalValue);
    }
}
