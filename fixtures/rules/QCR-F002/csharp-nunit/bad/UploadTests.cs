using NUnit.Framework;

namespace Shop.Tests;

public class UploadTests
{
    [Test] // expect: QCR-F002
    [Explicit]
    public void UploadsAnAvatar()
    {
        Assert.That(new Profile().Upload("avatar.png"), Is.True);
    }
}
