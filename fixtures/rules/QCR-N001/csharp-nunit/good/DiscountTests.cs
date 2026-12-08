using NUnit.Framework;

namespace Shop.Tests;

[TestFixture]
public class DiscountTests
{
    [Test]
    public void AppliesTenPercent() => Assert.That(new Discounts().Apply(100m, "SAVE10"), Is.EqualTo(90m));

    [Test]
    public void RejectsAnUnknownCode() => Assert.Throws<InvalidCouponException>(() => new Discounts().Apply(100m, "NOPE"));
}
