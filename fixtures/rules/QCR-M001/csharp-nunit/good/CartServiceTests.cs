using Moq;
using NSubstitute;
using NUnit.Framework;

namespace Shop.Tests;

public class CartServiceTests
{
    [Test]
    public void ReturnsTheTotal()
    {
        var repository = new Mock<ICartRepository>();
        repository.Setup(r => r.Lines("c-1")).Returns(new[] { new Line("backpack", 42m) });
        Assert.That(new CartService(repository.Object).Total("c-1"), Is.EqualTo(42m));
    }
}
