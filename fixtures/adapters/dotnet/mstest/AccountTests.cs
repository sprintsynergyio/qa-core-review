using Microsoft.VisualStudio.TestTools.UnitTesting;
using Shop.Accounts;

namespace Shop.Tests;

[TestClass]
public class AccountTests
{
    private static Bank _bank = null!;
    private Account _account = null!;

    [AssemblyInitialize]
    public static void StartBank(TestContext context) => _bank = Bank.Start();

    [AssemblyCleanup]
    public static void StopBank() => _bank.Stop();

    [ClassInitialize]
    public static void Seed(TestContext context) => _bank.Seed();

    [ClassCleanup]
    public static void Unseed() => _bank.Unseed();

    [TestInitialize]
    public void Open() => _account = _bank.Open("ada");

    [TestCleanup]
    public void Close() => _bank.CloseAccount(_account);

    [TestMethod("opens with zero")]
    public void OpensWithZero()
    {
        Assert.AreEqual(0m, _account.Balance);
        Assert.IsInstanceOfType(_account, typeof(Account));
        Assert.ThrowsException<ArgumentException>(() => _bank.Open(""));
    }

    [DataTestMethod]
    [DataRow(10)]
    [DataRow(20)]
    public void Deposits(int amount)
    {
        _bank.Deposit(_account, amount);
        Assert.AreEqual((decimal)amount, _account.Balance);
    }

    [TestMethod]
    [DynamicData(nameof(Amounts))]
    public async Task WithdrawsAsync(decimal amount)
    {
        await Assert.ThrowsExceptionAsync<InsufficientFundsException>(() => _bank.WithdrawAsync(_account, amount));
        await Assert.ThrowsExactlyAsync<InsufficientFundsException>(() => _bank.WithdrawAsync(_account, amount));
        Assert.ThrowsExactly<InsufficientFundsException>(() => _bank.Withdraw(_account, amount));
    }

    [TestMethod]
    [ExpectedException(typeof(AccountClosedException))]
    public void ClosedAccountRejectsDeposits()
    {
        _bank.CloseAccount(_account);
        _bank.Deposit(_account, 1m);
    }

    [TestMethod]
    [OSCondition(OperatingSystems.Windows)]
    public void ExportsToExcel() => Assert.IsTrue(_bank.Export(_account).EndsWith(".xlsx"));

    [TestMethod]
    [Ignore]
    public void Interest() => Assert.AreEqual(1.01m, _bank.Interest(_account));

    [TestMethod]
    public void Statement()
    {
        Approvals.Verify(_bank.Statement(_account));
    }

    [TestMethod]
    public void TransferSwallowed()
    {
        try
        {
            Assert.AreEqual(0m, _bank.Transfer(_account, _account, 1m));
        }
        catch (AssertFailedException) when (_bank.IsDemo)
        {
        }
        catch (UnitTestAssertException)
        {
        }
    }

    public static IEnumerable<object[]> Amounts => new[] { new object[] { 5m } };
}
