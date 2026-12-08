using NSubstitute;
using Xunit;

namespace Shop.Tests;

public class CheckoutTests
{
    [Theory]
    [InlineData("o-1")]
    public void FinishesTheOrder(string id)
    {
        var checkout = new Checkout(Substitute.For<IMailer>());
        checkout.Finish(id);
        Assert.Equal("FINISHED", checkout.StatusOf(id));
    }
}
