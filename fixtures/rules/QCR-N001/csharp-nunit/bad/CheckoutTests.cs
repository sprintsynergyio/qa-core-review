using NUnit.Framework;

namespace Shop.Tests;

public class CheckoutTests // expect: QCR-N001
{
    [Test]
    public void ShowsTheTotal()
    {
        Assert.That(new Checkout().Total("c-1"), Is.EqualTo(32.39m));
    }

    [Test]
    public void ShowsTheTax()
    {
        Assert.That(new Checkout().Tax("c-1"), Is.EqualTo(2.40m));
    }
}
