using FluentAssertions;
using NSubstitute;
using Xunit;

namespace Shop.Tests;

public class MailTests
{
    [Fact]
    public void SendsTheReceipt()
    {
        var mailer = Substitute.For<IMailer>();
        var checkout = new Checkout(mailer);
        checkout.Finish("o-1");
        Assert.Equal("FINISHED", checkout.StatusOf("o-1"));
        mailer.Received(); // expect: QCR-A003
    }
}
