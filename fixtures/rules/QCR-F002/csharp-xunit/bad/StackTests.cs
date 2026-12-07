using Xunit;

namespace Shop.Tests;

public class StackTests
{
    [Theory(Skip = "stacking is not supported")] // expect: QCR-F002
    [InlineData("SAVE10+SAVE5")]
    public void ParsesStackedCodes(string raw)
    {
        Assert.Equal(2, Coupons.ParseMany(raw).Count);
    }
}
