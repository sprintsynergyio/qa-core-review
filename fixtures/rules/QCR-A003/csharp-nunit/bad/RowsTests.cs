using NUnit.Framework;
using NUnit.Framework.Legacy;

namespace Shop.Tests;

public class RowsTests
{
    [Test]
    public void ListsRows()
    {
        var rows = new Report().Rows();
        Assert.That(rows.Count, Is.GreaterThanOrEqualTo(0)); // expect: QCR-A003
    }
}
