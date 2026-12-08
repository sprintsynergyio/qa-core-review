using Moq;
using NUnit.Framework;
using NUnit.Framework.Legacy;
using Shop.Domain;

namespace Shop.Tests
{
    [TestFixture]
    public class CartTests
    {
        private Cart _cart = null!;
        private Mock<ITaxTable> _taxes = null!;

        [OneTimeSetUp]
        public void LoadCatalog() => Catalog.Load("catalog.json");

        [SetUp]
        public void SetUp()
        {
            _taxes = new Mock<ITaxTable>();
            _cart = new Cart(_taxes.Object);
        }

        [TearDown]
        public void TearDown() => _cart.Clear();

        [OneTimeTearDown]
        public void UnloadCatalog() => Catalog.Unload();

        [Test]
        public void ClassicChecks()
        {
            _cart.Add("backpack", 29.99m);
            ClassicAssert.AreEqual(29.99m, _cart.Total);
            ClassicAssert.AreNotEqual(0m, _cart.Total);
            ClassicAssert.AreSame(_cart, _cart.Self);
            ClassicAssert.AreNotSame(_cart, new Cart(_taxes.Object));
            ClassicAssert.IsTrue(_cart.Count >= 0);
            ClassicAssert.IsFalse(_cart.IsEmpty);
            ClassicAssert.IsNull(_cart.Coupon);
            ClassicAssert.IsNotNull(_cart.Owner);
            ClassicAssert.IsEmpty(_cart.Warnings);
            ClassicAssert.IsNotEmpty(_cart.Items);
            ClassicAssert.Greater(_cart.Total, 1m);
            ClassicAssert.GreaterOrEqual(_cart.Total, 0m);
            ClassicAssert.Less(_cart.Total, 100m);
            ClassicAssert.LessOrEqual(_cart.Count, 10);
            ClassicAssert.Positive(_cart.Total);
            ClassicAssert.Negative(-_cart.Total);
            ClassicAssert.Zero(_cart.Discount);
            ClassicAssert.NotZero(_cart.Count);
            ClassicAssert.IsInstanceOf<Cart>(_cart);
            ClassicAssert.IsNotInstanceOf<string>(_cart);
            StringAssert.Contains("back", _cart.Items[0].Sku);
            StringAssert.StartsWith("ba", _cart.Items[0].Sku);
            StringAssert.EndsWith("ck", _cart.Items[0].Sku);
            StringAssert.AreEqualIgnoringCase("BACKPACK", _cart.Items[0].Sku);
            CollectionAssert.AreEquivalent(new[] { "backpack" }, _cart.Skus);
            CollectionAssert.AreNotEquivalent(new[] { "onesie" }, _cart.Skus);
            CollectionAssert.IsSubsetOf(_cart.Skus, Catalog.Skus);
            CollectionAssert.DoesNotContain(_cart.Skus, "onesie");
        }

        [Test]
        public void ConstraintChecks()
        {
            Assert.That(_cart.Total, Is.EqualTo(0m).Within(0.01m));
            Assert.That(_cart, Is.SameAs(_cart.Self));
            Assert.That(_cart.Skus, Is.EquivalentTo(new string[0]));
            Assert.That(_cart.Count, Is.Zero);
            Assert.That(_cart.IsEmpty, Is.True);
            Assert.That(_cart.IsLocked, Is.False);
            Assert.That(_cart.Coupon, Is.Null);
            Assert.That(_cart.Items, Is.Not.Empty);
            Assert.That(_cart.Items, Has.Exactly(1).Items);
            Assert.That(_cart.Items, Has.Count.GreaterThanOrEqualTo(0));
            Assert.That(_cart.Skus, Has.Length.AtLeast(1));
            Assert.That(_cart.Total, Is.GreaterThan(0m));
            Assert.That(_cart.Total, Is.LessThan(10m));
            Assert.That(_cart.Total, Is.LessThanOrEqualTo(10m));
            Assert.That(_cart.Count, Is.AtMost(3));
            Assert.That(_cart.Total, Is.Positive);
            Assert.That(-1, Is.Negative);
            Assert.That(_cart.Total, Is.InRange(0m, 10m));
            Assert.That(_cart.Skus, Does.Contain("backpack"));
            Assert.That(_cart.Skus, Contains.Item("backpack"));
            Assert.That(_cart.Skus, Has.Member("backpack"));
            Assert.That(_cart.Name, Does.Contain("cart"));
            Assert.That(_cart.Name, Does.StartWith("c"));
            Assert.That(_cart.Name, Does.EndWith("t"));
            Assert.That(_cart.Name, Does.Match("^c"));
            Assert.That(_cart.Name, Is.Not.Null);
            Assert.That(_cart.Skus, Is.SubsetOf(Catalog.Skus));
            Assert.That(_cart.Notes, Contains.Substring("y"));
            Assert.That(_cart, Is.InstanceOf<Cart>());
            Assert.That(_cart, Is.TypeOf<Cart>());
            Assert.That(_cart, Is.AssignableTo<object>());
            Assert.That(_cart.IsEmpty);
            Assert.That(() => _cart.Remove("x"), Throws.TypeOf<KeyNotFoundException>());
            Assert.That(() => _cart.Clear(), Throws.Nothing);
        }

        [TestCase("backpack", 29.99)]
        [TestCase("onesie", 7.99)]
        public void AddsAnItem(string sku, decimal price)
        {
            _cart.Add(sku, price);
            Assert.Multiple(() =>
            {
                Assert.That(_cart.Total, Is.EqualTo(price));
                Assert.That(_cart.Skus, Has.Member(sku));
            });
        }

        [TestCaseSource(nameof(Prices))]
        public async Task ThrowsAndCatches(decimal price)
        {
            Assert.Throws<ArgumentException>(() => _cart.Add("", price));
            Assert.ThrowsAsync<ArgumentException>(async () => await _cart.AddAsync("", price));
            Assert.Catch<Exception>(() => _cart.Add(null!, price));
            Assert.CatchAsync<Exception>(async () => await _cart.AddAsync(null!, price));
            Assert.DoesNotThrow(() => _cart.Add("onesie", price));
            Assert.DoesNotThrowAsync(async () => await _cart.AddAsync("bike-light", price));
            await Assert.MultipleAsync(async () => Assert.That(await _cart.TotalAsync(), Is.GreaterThan(0m)));
        }

        [Test, Ignore("waiting for the tax service")]
        public void TaxIsAdded()
        {
            _taxes.Setup(t => t.RateFor("CA")).Returns(0.0725m);
            Assert.That(_cart.TaxFor("CA"), Is.EqualTo(0m));
            _taxes.Verify(t => t.RateFor("CA"), Times.Never);
            _taxes.VerifyAll();
            _taxes.VerifyNoOtherCalls();
        }

        [Test]
        [Explicit]
        public void SlowRecalculation() => Assert.That(_cart.Recalculate(), Is.EqualTo(_cart.Total));

        [Test]
        [Platform(Exclude = "Linux")]
        public void PrintsReceipt()
        {
            Assume.That(Printer.IsInstalled);
            Assert.That(_cart.Print(), Is.True);
        }

        [Test]
        public void Ignored() => Assert.Ignore("not ready");

        [Test]
        public void Inconclusive()
        {
            if (!Catalog.IsLoaded) Assert.Inconclusive("catalog missing");
            if (_cart.IsLocked) return;
            Assert.Pass("done");
            Assert.That(_cart.Count, Is.EqualTo(0));
        }

        [Test]
        public void Swallowed()
        {
            try
            {
                Assert.That(_cart.Total, Is.EqualTo(1m));
            }
            catch (AssertionException)
            {
                Console.WriteLine("ignored");
            }
            for (var i = 0; i < 3; i++)
            {
                if (i == 1) continue;
                if (i == 2) break;
            }
            Assert.That(_cart.Count, Is.Not.EqualTo(-1).Or.Not.EqualTo(-2));
            throw new InvalidOperationException("unfinished");
        }

        private static IEnumerable<decimal> Prices() => new[] { 1m, 2m };

        [TestFixture]
        public class WhenEmpty
        {
            [Test]
            public void HasNoTotal() => Assert.That(new Cart(null!).Total, Is.Zero);
        }
    }
}
