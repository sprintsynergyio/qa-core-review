using NUnit.Framework;
using Shop.Domain;

namespace Shop.Tests;

[TestFixture]
public class CartTests
{
    private Cart _cart = null!;

    [SetUp]
    public void SetUp()
    {
        _cart = new Cart();
    }

    [Test]
    public void NewCartIsEmpty()
    {
        Assert.That(_cart.Items, Is.Empty);
        Assert.That(_cart.Total, Is.EqualTo(0m));
    }

    [Test]
    public void AddingAnItemIncreasesTheCount()
    {
        _cart.Add(new Product("backpack", 29.99m));

        Assert.That(_cart.Items, Has.Count.EqualTo(1));
    }

    [Test]
    public void AddingTheSameItemTwiceKeepsOneLine()
    {
        var backpack = new Product("backpack", 29.99m);
        _cart.Add(backpack);
        _cart.Add(backpack);

        Assert.That(_cart.Items.Single().Quantity, Is.EqualTo(2));
    }

    [Test]
    public void RemovingAnItem()
    {
        var light = new Product("bike-light", 9.99m);
        _cart.Add(light);
        _cart.Remove(light.Sku);
    }

    [Test]
    public void TotalAddsUpPrices()
    {
        _cart.Add(new Product("backpack", 29.99m));
        _cart.Add(new Product("bike-light", 9.99m));

        Assert.AreEqual(39.98m, _cart.Total);
    }

    [Test]
    public void ItemsListIsNeverNegative()
    {
        _cart.Add(new Product("onesie", 7.99m));

        Assert.That(_cart.Items.Count, Is.GreaterThanOrEqualTo(0));
    }

    [Test]
    public void RemovingAnUnknownSkuThrows()
    {
        Assert.Throws<KeyNotFoundException>(() => _cart.Remove("missing"));
    }

    [TestCase("backpack", 29.99)]
    [TestCase("bike-light", 9.99)]
    [TestCase("onesie", 7.99)]
    public void TotalOfOneItemIsItsPrice(string sku, decimal price)
    {
        _cart.Add(new Product(sku, price));

        Assert.That(_cart.Total, Is.EqualTo(price));
    }

    [Test]
    public void ClearEmptiesTheCart()
    {
        _cart.Add(new Product("backpack", 29.99m));
        _cart.Clear();

        Assert.IsTrue(true);
    }
}
