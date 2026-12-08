using NUnit.Framework;

namespace Shop.Tests;

public class UploadTests
{
    [Test]
    [Platform(Exclude = "Win", Reason = "The file picker is not supported on Windows CI")]
    public void UploadsAnAvatar()
    {
        Assert.That(new Profile().Upload("avatar.png"), Is.True);
    }
}
