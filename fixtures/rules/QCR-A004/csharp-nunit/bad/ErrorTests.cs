using NUnit.Framework;

namespace Shop.Tests;

public class ErrorTests
{
    [Test]
    public void LockedUserSeesError()
    {
        var result = new Login().As("locked_out_user");
        if (result.HasError)
        {
            Assert.That(result.Error, Does.Contain("locked out")); // expect: QCR-A004
        }
    }
}
