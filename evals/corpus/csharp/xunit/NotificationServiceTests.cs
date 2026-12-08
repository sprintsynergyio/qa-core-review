using NSubstitute;
using Shop.Notifications;
using Xunit;

namespace Shop.Api.Tests;

public class NotificationServiceTests
{
    private readonly IEmailSender _email = Substitute.For<IEmailSender>();
    private readonly ISmsSender _sms = Substitute.For<ISmsSender>();
    private readonly NotificationService _service;

    public NotificationServiceTests()
    {
        _service = new NotificationService(_email, _sms);
    }

    [Fact]
    public async Task ShippedOrderSendsAnEmail()
    {
        await _service.OrderShippedAsync(new Customer("ada@example.test", phone: null), "o-1");

        await _email.Received(1).SendAsync("ada@example.test", Arg.Is<string>(s => s.Contains("o-1")));
    }

    [Fact]
    public async Task CustomerWithoutPhoneGetsNoSms()
    {
        await _service.OrderShippedAsync(new Customer("ada@example.test", phone: null), "o-1");

        await _sms.DidNotReceive().SendAsync(Arg.Any<string>(), Arg.Any<string>());
    }

    [Fact]
    public async Task CustomerWithPhoneGetsBoth()
    {
        await _service.OrderShippedAsync(new Customer("kim@example.test", phone: "+15550100"), "o-2");

        _email.Received();
        await _sms.Received(1).SendAsync("+15550100", Arg.Any<string>());
    }

    [Fact]
    public async Task FailedEmailFallsBackToSms()
    {
        _email.SendAsync(Arg.Any<string>(), Arg.Any<string>()).Returns(Task.FromException(new SmtpDownException()));

        var result = await _service.OrderShippedAsync(new Customer("lin@example.test", phone: "+15550101"), "o-3");

        Assert.Equal(Channel.Sms, result.DeliveredVia);
    }

    [Fact]
    public async Task MessagesAreSentInOrder()
    {
        await _service.OrderShippedAsync(new Customer("kim@example.test", phone: "+15550100"), "o-4");

        Received.InOrder(async () =>
        {
            await _email.SendAsync("kim@example.test", Arg.Any<string>());
            await _sms.SendAsync("+15550100", Arg.Any<string>());
        });
    }

    [Fact]
    public void TemplateIsChosenByLanguage()
    {
        var template = _service.TemplateFor("de");
        Assert.Equal("versand-de", template.Name);
    }
}
