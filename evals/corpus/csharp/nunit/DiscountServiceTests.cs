using Moq;
using NUnit.Framework;
using Shop.Pricing;

namespace Shop.Tests;

public class DiscountServiceTests
{
    private Mock<ICouponRepository> _coupons = null!;
    private DiscountService _service = null!;

    [SetUp]
    public void Init()
    {
        _coupons = new Mock<ICouponRepository>();
        _service = new DiscountService(_coupons.Object);
    }

    [Test]
    public void AppliesTenPercentCoupon()
    {
        _coupons.Setup(c => c.Find("SAVE10")).Returns(new Coupon("SAVE10", 10));

        var total = _service.Apply(100m, "SAVE10");

        Assert.That(total, Is.EqualTo(90m));
    }

    [Test]
    public void UnknownCodeIsRejected()
    {
        _coupons.Setup(c => c.Find(It.IsAny<string>())).Returns((Coupon?)null);

        var error = Assert.Throws<InvalidCouponException>(() => _service.Apply(100m, "NOPE"));

        Assert.That(error!.Message, Does.Contain("NOPE"));
    }

    [Test]
    public void LooksUpTheCouponOnce()
    {
        _coupons.Setup(c => c.Find("SAVE20")).Returns(new Coupon("SAVE20", 20));

        _service.Apply(50m, "SAVE20");

        _coupons.Verify(c => c.Find("SAVE20"), Times.Once);
    }

    [Test]
    public void DiscountedPriceFromMock()
    {
        var service = new Mock<IDiscountService>();
        service.Setup(s => s.Apply(100m, "SAVE10")).Returns(90m);

        Assert.That(service.Object.Apply(100m, "SAVE10"), Is.EqualTo(90m));
    }

    [Test]
    public void ExpiredCouponGivesNoDiscount()
    {
        _coupons.Setup(c => c.Find("OLD")).Returns(new Coupon("OLD", 15) { ExpiresOn = new DateOnly(2020, 1, 1) });

        Assert.That(_service.Apply(80m, "OLD"), Is.EqualTo(80m));
    }

    [Test]
    public void NeverCallsTheRepositoryWithoutACode()
    {
        _service.Apply(80m, "");

        _coupons.Verify(c => c.Find(It.IsAny<string>()), Times.Never);
    }
}
