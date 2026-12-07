using NUnit.Framework;

namespace Shop.Tests;

public class AnimationTests
{
    [Test]
    public void EndsTheAnimation()
    {
        var banner = new Banner();
        banner.Start();
        // qa-core-review-disable-next-line QCR-W001
        Thread.Sleep(500);
        Assert.That(banner.IsDone, Is.True);
    }
}
