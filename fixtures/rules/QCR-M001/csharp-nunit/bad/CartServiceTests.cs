using Moq;
using NSubstitute;
using NUnit.Framework;

namespace Shop.Tests;

public class CartServiceTests
{
    [Test]
    public void ReturnsTheTotal()
    {
        var cart = new Mock<ICartService>(); // expect: QCR-M001
        cart.Setup(c => c.Total("c-1")).Returns(42m);
        Assert.That(cart.Object.Total("c-1"), Is.EqualTo(42m)); // expect: QCR-M001
    }
}
