using Moq;
using NSubstitute;
using NUnit.Framework;

namespace Shop.Tests;

public class TaxTests
{
    [Test]
    public void UsesTheStateRate()
    {
        var rates = Substitute.For<IRates>();
        rates.For("CA").Returns(0.0725m);
        Assert.That(new Tax(rates).On(100m, "CA"), Is.EqualTo(7.25m));
    }
}
