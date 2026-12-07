using Xunit;

namespace Shop.Tests;

public class RankingTests
{
    [Fact]
    public void BestMatchComesFirst()
    {
        Assert.Equal("bike-light", new Search().Find("bike").First().Sku);
    }
}
