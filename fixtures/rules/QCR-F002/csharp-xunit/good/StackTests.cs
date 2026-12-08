using Xunit;

namespace Shop.Tests;

public class StackTests
{
    [Theory]
    [InlineData("SAVE10+SAVE5")]
    public void ParsesStackedCodes(string raw)
    {
        Assert.Equal(2, Coupons.ParseMany(raw).Count);
    }
}
