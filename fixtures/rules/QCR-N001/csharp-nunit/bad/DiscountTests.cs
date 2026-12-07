using NUnit.Framework;

namespace Shop.Tests;

[TestFixture] // expect: QCR-N001
public class DiscountTests
{
    [Test]
    public void AppliesTenPercent() => Assert.That(new Discounts().Apply(100m, "SAVE10"), Is.EqualTo(90m));

    [Test]
    public void AppliesTwentyPercent() => Assert.That(new Discounts().Apply(100m, "SAVE20"), Is.EqualTo(80m));
}
