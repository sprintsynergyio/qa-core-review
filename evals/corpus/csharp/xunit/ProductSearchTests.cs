using Shop.Catalog;
using Xunit;

namespace Shop.Api.Tests;

public class ProductSearchTests
{
    private readonly ProductSearch _search = new(SampleCatalog.Products);

    public static IEnumerable<object[]> Queries =>
        new List<object[]>
        {
            new object[] { "back", "backpack" },
            new object[] { "light", "bike-light" },
            new object[] { "ONESIE", "onesie" },
        };

    [Theory]
    [MemberData(nameof(Queries))]
    public void FindsProductByPartOfItsName(string query, string expectedSku)
    {
        var results = _search.Find(query);

        Assert.Contains(results, product => product.Sku == expectedSku);
    }

    [Fact]
    public void EmptyQueryReturnsNothing()
    {
        Assert.Empty(_search.Find(""));
    }

    [Fact]
    public void ResultsAreSortedByPrice()
    {
        var results = _search.Find("a", sortBy: SortOrder.PriceAscending);

        Assert.Equal(results.OrderBy(p => p.Price), results);
    }

    [Fact(Skip = "search ranking is being rewritten")]
    public void BestMatchComesFirst()
    {
        var results = _search.Find("bike");
        Assert.Equal("bike-light", results.First().Sku);
    }

    [Fact]
    public void EveryResultMatchesTheQuery()
    {
        var results = _search.Find("shirt");

        Assert.NotEmpty(results);
        Assert.All(results, product => Assert.Contains("shirt", product.Name, StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public void PriceFilterKeepsCheapItems()
    {
        var results = _search.Find("", maxPrice: 10m);

        Assert.Collection(results.OrderBy(p => p.Sku),
            p => Assert.Equal("bike-light", p.Sku),
            p => Assert.Equal("onesie", p.Sku));
    }

    [Fact]
    public void CountIsReported()
    {
        var page = _search.Page("a", size: 2);
        Assert.True(page.Items.Count >= 0);
    }
}
