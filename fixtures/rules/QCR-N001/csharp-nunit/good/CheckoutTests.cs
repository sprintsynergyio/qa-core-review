using NUnit.Framework;

namespace Shop.Tests;

public class CheckoutTests
{
    [Test]
    public void ShowsTheTotal()
    {
        Assert.That(new Checkout().Total("c-1"), Is.EqualTo(32.39m));
    }

    [Test]
    public void MissingPostalCodeIsRequired()
    {
        Assert.That(new Checkout().Submit("Ada", "Lovelace", "").Error, Does.Contain("Postal Code is required"));
    }
}
