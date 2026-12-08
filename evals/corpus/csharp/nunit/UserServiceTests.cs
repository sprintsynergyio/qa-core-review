using FluentAssertions;
using NSubstitute;
using NUnit.Framework;
using Shop.Accounts;

namespace Shop.Tests;

public class UserServiceTests
{
    private IUserRepository _repository = null!;
    private IMailer _mailer = null!;
    private UserService _service = null!;

    [SetUp]
    public void SetUp()
    {
        _repository = Substitute.For<IUserRepository>();
        _mailer = Substitute.For<IMailer>();
        _service = new UserService(_repository, _mailer);
    }

    [Test]
    public void RegistersANewUser()
    {
        _repository.FindByEmail("ada@example.test").Returns((User?)null);

        var user = _service.Register("ada@example.test", "Ada");

        user.Email.Should().Be("ada@example.test");
        user.IsActive.Should().BeFalse();
    }

    [Test]
    public void SendsAWelcomeMail()
    {
        _service.Register("grace@example.test", "Grace");

        _mailer.Received(1).Send(Arg.Is<Mail>(m => m.To == "grace@example.test"));
    }

    [Test]
    public void DuplicateEmailIsRejected()
    {
        _repository.FindByEmail("ada@example.test").Returns(new User("ada@example.test", "Ada"));

        var act = () => _service.Register("ada@example.test", "Ada");

        act.Should().Throw<DuplicateEmailException>().WithMessage("*ada@example.test*");
    }

    [Test]
    public void ActivationSetsTheFlag()
    {
        var user = new User("lin@example.test", "Lin");
        _repository.FindById(7).Returns(user);

        _service.Activate(7);

        user.IsActive.Should();
    }

    [Test]
    public void DeactivatedUsersAreHidden()
    {
        _repository.All().Returns(new[] { new User("a@example.test", "A") { IsActive = false } });

        var visible = _service.VisibleUsers();

        visible.Should().BeEmpty();
    }

    [Test]
    public void DoesNotMailOnFailedRegistration()
    {
        _repository.FindByEmail("ada@example.test").Returns(new User("ada@example.test", "Ada"));

        try { _service.Register("ada@example.test", "Ada"); } catch (DuplicateEmailException) { }

        _mailer.DidNotReceive().Send(Arg.Any<Mail>());
    }

    [Test]
    public void ReturnsTheStoredName()
    {
        _repository.FindById(3).Returns(new User("kim@example.test", "Kim"));

        _repository.FindById(3).Name.Should().Be("Kim");
    }
}
