using Xunit;

namespace Shop.Tests;

public class LoginTests
{
    [Fact]
    public void StandardUserLogsIn()
    {
        var result = new Login().As("standard_user");
        Assert.Equal("/inventory.html", result.Path);
    }

    [Fact] // expect: QCR-D001
    public void StandardUserCanLogIn()
    {
        var result = new Login().As("standard_user");
        Assert.Equal("/inventory.html", result.Path);
    }
}
