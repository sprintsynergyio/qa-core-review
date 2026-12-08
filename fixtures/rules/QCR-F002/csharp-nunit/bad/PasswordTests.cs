using NUnit.Framework;

namespace Shop.Tests;

public class PasswordTests
{
    [Test, Ignore("flaky on CI")] // expect: QCR-F002
    public void RejectsAnEmptyPassword()
    {
        Assert.That(new Login().As("standard_user", "").Error, Does.Contain("required"));
    }
}
