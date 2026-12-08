using Xunit;

namespace Shop.Tests;

public class LoginTests
{
    [Theory]
    [InlineData("standard_user")]
    [InlineData("performance_glitch_user")]
    public void UserLogsIn(string user)
    {
        var result = new Login().As(user);
        Assert.Equal("/inventory.html", result.Path);
    }
}
