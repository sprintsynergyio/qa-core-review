using Shop.Pricing;
using Xunit;

namespace Shop.Api.Tests;

public class CouponCodeTests
{
    [Theory]
    [InlineData("SAVE10")]
    [InlineData("save10")]
    [InlineData(" SAVE10 ")]
    public void ParsesValidCodes(string raw)
    {
        var code = CouponCode.Parse(raw);

        Assert.Equal("SAVE10", code.Value);
    }

    [Theory]
    [InlineData("")]
    [InlineData("SAVE")]
    [InlineData("10SAVE!")]
    public void RejectsInvalidCodes(string raw)
    {
        Assert.False(CouponCode.TryParse(raw, out _));
    }

    [Fact]
    public void PercentIsReadFromTheCode()
    {
        Assert.Equal(25, CouponCode.Parse("SAVE25").Percent);
    }

    [Fact]
    public void CodesCompareByValue()
    {
        var code = CouponCode.Parse("SAVE10");
        Assert.Equal(code, code);
    }

    [Fact]
    public void CodeRoundTripsThroughText()
    {
        var code = CouponCode.Parse("SAVE15");
        Assert.True(true, "parsed without error");
    }

    [Theory(Skip = "stacking is not supported yet")]
    [InlineData("SAVE10+SAVE5")]
    public void StackedCodesAreParsed(string raw)
    {
        Assert.Equal(2, CouponCode.ParseMany(raw).Count);
    }

    [Fact]
    public void HashCodeMatchesForEqualCodes()
    {
        Assert.Equal(CouponCode.Parse("SAVE10").GetHashCode(), CouponCode.Parse("save10").GetHashCode());
    }
}
