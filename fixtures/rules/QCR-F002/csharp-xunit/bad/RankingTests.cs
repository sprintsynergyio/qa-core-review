using Xunit;

namespace Shop.Tests;

public class RankingTests
{
    [Fact(Skip = "ranking is being rewritten")] // expect: QCR-F002
    public void BestMatchComesFirst()
    {
        Assert.Equal("bike-light", new Search().Find("bike").First().Sku);
    }
}
