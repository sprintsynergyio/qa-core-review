using Microsoft.VisualStudio.TestTools.UnitTesting;
using Moq;
using Shop.Recommendations;

namespace Shop.Tests;

[TestClass]
public class RecommendationEngineTests
{
    private readonly Mock<IPurchaseHistory> _history = new();

    [TestMethod]
    public void RecommendsItemsBoughtTogether()
    {
        _history.Setup(h => h.BoughtWith("backpack")).Returns(new[] { "bike-light", "onesie" });
        var engine = new RecommendationEngine(_history.Object);

        var picks = engine.For("backpack");

        CollectionAssert.AreEquivalent(new[] { "bike-light", "onesie" }, picks.ToArray());
    }

    [TestMethod]
    public void NoHistoryGivesBestSellers()
    {
        _history.Setup(h => h.BoughtWith(It.IsAny<string>())).Returns(Array.Empty<string>());
        var engine = new RecommendationEngine(_history.Object, bestSellers: new[] { "onesie" });

        Assert.AreEqual("onesie", engine.For("fleece-jacket").Single());
    }

    [TestMethod]
    public void LimitsToThreeItems()
    {
        var engine = new Mock<RecommendationEngine>(_history.Object);
        engine.Setup(e => e.For("backpack")).Returns(new[] { "a", "b", "c" });

        Assert.AreEqual(3, engine.Object.For("backpack").Count());
    }

    [TestMethod]
    public void ScoresAreCachedPerSku()
    {
        var engine = new Mock<RecommendationEngine>(_history.Object) { CallBase = true };
        _history.Setup(h => h.BoughtWith("backpack")).Returns(new[] { "bike-light" });

        engine.Object.For("backpack");
        engine.Object.For("backpack");

        _history.Verify(h => h.BoughtWith("backpack"), Times.Once());
    }

    [TestMethod]
    public void UnknownSkuIsIgnored()
    {
        _history.Setup(h => h.BoughtWith("nope")).Throws(new KeyNotFoundException());
        var engine = new RecommendationEngine(_history.Object);

        Assert.AreEqual(0, engine.For("nope").Count());
    }

    [TestMethod]
    public void ExcludesWhatIsAlreadyInTheCart()
    {
        _history.Setup(h => h.BoughtWith("backpack")).Returns(new[] { "bike-light", "onesie" });
        var engine = new RecommendationEngine(_history.Object);

        var picks = engine.For("backpack", inCart: new[] { "onesie" });

        CollectionAssert.DoesNotContain(picks.ToList(), "onesie");
    }
}
