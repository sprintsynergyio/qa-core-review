using NUnit.Framework;

namespace Shop.Tests;

public class PasswordTests
{
    [Test]
    public void RejectsAnEmptyPassword()
    {
        Assert.That(new Login().As("standard_user", "").Error, Does.Contain("required"));
    }
}
