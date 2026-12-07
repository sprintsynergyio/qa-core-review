using Moq;
using NSubstitute;
using NUnit.Framework;

namespace Shop.Tests;

public class PricingTests
{
    private readonly Mock<ICatalog> _catalog = new();

    [Test]
    public void PricesTheBackpack()
    {
        _catalog.Setup(c => c.ListPrice("backpack")).Returns(29.99m);
        Assert.That(new Pricing(_catalog.Object).For("backpack"), Is.EqualTo(29.99m));
    }
}
