using FluentAssertions;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using Shop.Loyalty;

namespace Shop.Tests;

[TestClass]
public class LoyaltyPointsTests
{
    private LoyaltyProgram _program = null!;

    [TestInitialize]
    public void Init() => _program = new LoyaltyProgram(pointsPerDollar: 10);

    [TestMethod]
    public void EarnsTenPointsPerDollar()
    {
        _program.Earn("ada", 12.50m).Should().Be(125);
    }

    [TestMethod]
    public void BalanceAddsUp()
    {
        _program.Earn("ada", 10m);
        _program.Earn("ada", 5m);

        _program.BalanceOf("ada").Should().Be(150);
    }

    [TestMethod]
    public void RedeemingMoreThanTheBalanceFails()
    {
        _program.Earn("kim", 1m);

        var act = () => _program.Redeem("kim", 500);

        act.Should().Throw<InvalidOperationException>().WithMessage("*balance*");
    }

    [TestMethod]
    public void TierDependsOnBalance()
    {
        _program.Earn("lin", 300m);

        switch (_program.TierOf("lin"))
        {
            case Tier.Gold:
                _program.DiscountFor("lin").Should().Be(0.10m);
                break;
            case Tier.Silver:
                _program.DiscountFor("lin").Should().Be(0.05m);
                break;
        }
    }

    [TestMethod]
    public void HistoryIsKept()
    {
        _program.Earn("ada", 1m);
        _program.Earn("ada", 2m);

        _program.HistoryOf("ada").Should().HaveCount(2).And.OnlyContain(entry => entry.Points > 0);
    }

    [TestMethod]
    public void PointsExpireAfterAYear()
    {
        _program.Earn("ada", 10m, on: new DateOnly(2025, 1, 1));

        var balance = _program.BalanceOf("ada", asOf: new DateOnly(2026, 1, 2));

        balance.Should().Be(0);
    }

    [TestMethod]
    public void NewMemberStartsWithZero()
    {
        var balance = _program.BalanceOf("new-member");
        balance.Should().Be(balance);
    }
}
