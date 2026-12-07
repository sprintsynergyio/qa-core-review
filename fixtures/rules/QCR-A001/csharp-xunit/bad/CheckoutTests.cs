using NSubstitute;
using Xunit;

namespace Shop.Tests;

public class CheckoutTests
{
    [Theory] // expect: QCR-A001
    [InlineData("o-1")]
    public void FinishesTheOrder(string id)
    {
        var mailer = Substitute.For<IMailer>();
        new Checkout(mailer).Finish(id);
    }
}
