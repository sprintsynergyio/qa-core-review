using Moq;
using NSubstitute;
using NUnit.Framework;

namespace Shop.Tests;

public class PricingTests
{
    private readonly Mock<Pricing> _pricing = new(); // expect: QCR-M001

    [Test]
    public void PricesTheBackpack()
    {
        _pricing.Setup(p => p.For("backpack")).Returns(29.99m);
        Assert.That(_pricing.Object.For("backpack"), Is.EqualTo(29.99m)); // expect: QCR-M001
    }
}
