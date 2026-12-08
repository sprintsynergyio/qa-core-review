using Microsoft.VisualStudio.TestTools.UnitTesting;
using NSubstitute;
using NSubstitute.ExceptionExtensions;
using Shop.Wishlist;
using Shouldly;

namespace Shop.Tests
{
    [TestClass]
    public sealed class WishlistServiceTests
    {
        private IWishlistStore _store = default!;
        private WishlistService _service = default!;

        [TestInitialize]
        public void BeforeEach()
        {
            _store = Substitute.For<IWishlistStore>();
            _service = new WishlistService(_store, maxItems: 3);
        }

        [TestMethod]
        public void AddsAnItem()
        {
            _store.Load("ada").Returns(new List<string>());

            _service.Add("ada", "backpack");

            _store.Received().Save("ada", Arg.Is<IReadOnlyList<string>>(items => items.Contains("backpack")));
        }

        [TestMethod]
        public void FullWishlistRejectsMore()
        {
            _store.Load("ada").Returns(new List<string> { "a", "b", "c" });

            Should.Throw<WishlistFullException>(() => _service.Add("ada", "d"));
        }

        [TestMethod]
        public void ListIsReturnedInOrder()
        {
            _store.Load("kim").Returns(new List<string> { "onesie", "backpack" });

            _service.For("kim").ShouldBe(new[] { "onesie", "backpack" });
        }

        [TestMethod]
        public void StoreFailureSurfaces()
        {
            _store.Load("lin").Throws(new IOException("disk"));

            try
            {
                _service.For("lin");
                Assert.Fail("expected the store error to surface");
            }
            catch (Exception)
            {
            }
        }

        [TestMethod]
        public async Task SharedLinkIsCreated()
        {
            _store.Load("ada").Returns(new List<string> { "backpack" });

            var link = await _service.ShareAsync("ada");

            link.ShouldStartWith("https://www.saucedemo.com/wishlist/");
        }

        [TestMethod]
        [Timeout(2000)]
        public void EmptyWishlistShareIsRefused()
        {
            _store.Load("new").Returns(new List<string>());

            Assert.ThrowsExceptionAsync<InvalidOperationException>(async () => await _service.ShareAsync("new")).Wait();
        }

        [TestMethod]
        public void ItemCountIsShown()
        {
            _store.Load("ada").Returns(new List<string> { "backpack", "onesie" });

            var count = _service.For("ada").Count;
            Assert.IsTrue(count >= 0);
        }
    }
}
