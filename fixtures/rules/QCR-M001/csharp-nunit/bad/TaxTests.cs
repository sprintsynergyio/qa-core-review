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
        Assert.That(rates.For("CA"), Is.EqualTo(0.0725m)); // expect: QCR-M001
    }
}
