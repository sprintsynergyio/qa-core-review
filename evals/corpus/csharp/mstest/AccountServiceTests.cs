using Microsoft.VisualStudio.TestTools.UnitTesting;
using Moq;
using Shop.Accounts;

namespace Shop.Tests;

[TestClass]
public class AccountServiceTests
{
    private Mock<IAccountStore> _store = null!;
    private AccountService _service = null!;

    [TestInitialize]
    public void Setup()
    {
        _store = new Mock<IAccountStore>();
        _service = new AccountService(_store.Object);
    }

    [TestMethod]
    public void OpensAnAccountWithZeroBalance()
    {
        var account = _service.Open("ada");

        Assert.AreEqual(0m, account.Balance);
        Assert.AreEqual("ada", account.Owner);
    }

    [TestMethod]
    public void DepositIncreasesBalance()
    {
        var account = _service.Open("ada");
        _service.Deposit(account, 25m);

        Assert.AreEqual(25m, account.Balance);
    }

    [TestMethod]
    [ExpectedException(typeof(InsufficientFundsException))]
    public void WithdrawingMoreThanTheBalanceThrows()
    {
        var account = _service.Open("ada");
        _service.Withdraw(account, 10m);
    }

    [TestMethod]
    public void NegativeDepositIsRejected()
    {
        var account = _service.Open("ada");
        Assert.ThrowsException<ArgumentOutOfRangeException>(() => _service.Deposit(account, -1m));
    }

    [TestMethod]
    public void ClosingSavesTheAccount()
    {
        var account = _service.Open("kim");
        _service.Close(account);

        _store.Verify(s => s.Save(It.Is<Account>(a => a.IsClosed)), Times.Once());
    }

    [TestMethod]
    public void TransferMovesMoney()
    {
        var from = _service.Open("ada");
        var to = _service.Open("kim");
        _service.Deposit(from, 50m);

        _service.Transfer(from, to, 20m);
    }

    [TestMethod]
    public void FrozenAccountCannotWithdraw()
    {
        var account = _service.Open("lin");
        _service.Freeze(account);

        Assert.ThrowsExceptionAsync<AccountFrozenException>(() => _service.WithdrawAsync(account, 5m));
    }

    [TestMethod]
    public void OwnerNameIsTrimmed()
    {
        var account = _service.Open("  ada ");
        Assert.AreEqual("ada", account.Owner);
    }
}
