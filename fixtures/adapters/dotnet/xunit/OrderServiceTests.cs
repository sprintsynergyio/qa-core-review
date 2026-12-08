using System.Net;
using System.Net.Http.Json;
using AutoFixture.Xunit2;
using FluentAssertions;
using NSubstitute;
using Shouldly;
using VerifyXunit;
using Xunit;

namespace Shop.Api.Tests;

public class OrderServiceTests : IDisposable, IAsyncLifetime
{
    private readonly IOrderRepository _orders = Substitute.For<IOrderRepository>();
    private readonly IPricing _pricing;
    private readonly OrderService _service;
    private readonly HttpClient _client = new() { BaseAddress = new Uri("https://api.example.test") };

    public OrderServiceTests()
    {
        _pricing = Substitute.ForPartsOf<Pricing>();
        _service = new OrderService(_orders, _pricing);
    }

    public Task InitializeAsync() => _client.PostAsync("/seed", null);

    public async Task DisposeAsync() => await _client.DeleteAsync("/seed");

    public void Dispose()
    {
        _client.Dispose();
        Environment.SetEnvironmentVariable("SHOP_REGION", null);
    }

    public static IEnumerable<object[]> Totals => new[] { new object[] { 1m }, new object[] { 2m } };

    [Fact(DisplayName = "places an order")]
    public async Task PlacesAnOrder()
    {
        _orders.Next().Returns("o-1");
        _orders.NextAsync().ReturnsForAnyArgs(Task.FromResult("o-2"));
        var order = await _service.PlaceAsync("c-1");
        Assert.Equal("o-1", order.Id);
        Assert.NotEqual("o-0", order.Id);
        Assert.StrictEqual(order, order.Self);
        Assert.Same(order, order.Self);
        Assert.NotSame(order, new Order("o-9"));
        Assert.Equivalent(new { Id = "o-1" }, order);
        Assert.True(order.IsOpen);
        Assert.False(order.IsPaid);
        Assert.Null(order.PaidAt);
        Assert.NotNull(order.CreatedAt);
        Assert.Empty(order.Notes);
        Assert.NotEmpty(order.Lines);
        Assert.Single(order.Lines);
        Assert.Contains("c-1", order.Customer);
        Assert.DoesNotContain("x", order.Customer);
        Assert.StartsWith("o-", order.Id);
        Assert.EndsWith("1", order.Id);
        Assert.Matches("^o-\\d$", order.Id);
        Assert.DoesNotMatch("^x", order.Id);
        Assert.Subset(new HashSet<string> { "a", "b" }, order.Tags);
        Assert.InRange(order.Total, 0m, 100m);
        Assert.IsType<Order>(order);
        Assert.IsNotType<string>(order);
        Assert.IsAssignableFrom<object>(order);
        Assert.All(order.Lines, line => Assert.True(line.Quantity > 0));
        Assert.Collection(order.Lines, line => Assert.Equal("backpack", line.Sku));
        Assert.Raises<EventArgs>(h => order.Changed += h, h => order.Changed -= h, () => order.Touch());
        await Assert.RaisesAsync<EventArgs>(h => order.Changed += h, h => order.Changed -= h, () => order.TouchAsync());
        Assert.Throws<ArgumentException>(() => _service.Place(""));
        await Assert.ThrowsAnyAsync<Exception>(() => _service.PlaceAsync(""));
        Assert.ThrowsAny<Exception>(() => _service.Place(null!));
        Assert.ThrowsAsync<ArgumentException>(() => _service.PlaceAsync(""));
        await _orders.Received(1).SaveAsync(Arg.Any<Order>());
        _orders.DidNotReceive().Delete(Arg.Any<string>());
        _orders.ReceivedWithAnyArgs().Save(default!);
        _orders.DidNotReceiveWithAnyArgs().Archive(default!);
        _orders.Received();
        Received.InOrder(() => _orders.Save(order));
    }

    [Theory]
    [InlineData(1)]
    [InlineData(2)]
    public void FluentChecks(int quantity)
    {
        var order = _service.Place("c-1", quantity);
        order.Id.Should().Be("o-1");
        order.Id.Should().NotBe("o-0");
        order.Should().BeEquivalentTo(new { Id = "o-1" });
        order.Should().NotBeEquivalentTo(new { Id = "o-9" });
        order.Tags.Should().Equal("a");
        order.Should().BeSameAs(order.Self);
        order.Total.Should().BeCloseTo(10m, 0.01m);
        order.Weight.Should().BeApproximately(1.5, 0.1);
        order.IsOpen.Should().BeTrue();
        order.IsPaid.Should().BeFalse();
        order.PaidAt.Should().BeNull();
        order.CreatedAt.Should().NotBeNull().And.NotBe(default);
        order.Notes.Should().BeEmpty();
        order.Lines.Should().NotBeEmpty();
        order.Customer.Should().NotBeNullOrEmpty();
        order.Coupon.Should().BeNullOrEmpty();
        order.Lines.Should().HaveCount(quantity);
        order.Lines.Should().ContainSingle().Which.Sku.Should().Be("backpack");
        order.Tags.Should().Contain("a");
        order.Tags.Should().NotContain("z");
        order.Prices.Should().ContainKey("backpack");
        order.Lines.Should().ContainEquivalentOf(new { Sku = "backpack" });
        order.Lines.Should().OnlyContain(line => line.Quantity > 0);
        order.Id.Should().StartWith("o-");
        order.Id.Should().EndWith("1");
        order.Id.Should().Match("o-*");
        order.Id.Should().MatchRegex("^o-");
        order.Total.Should().BeGreaterThan(0m);
        order.Total.Should().BeGreaterThanOrEqualTo(0m);
        order.Total.Should().BeGreaterOrEqualTo(0m);
        order.Total.Should().BeLessThan(100m);
        order.Total.Should().BeLessThanOrEqualTo(100m);
        order.Total.Should().BeLessOrEqualTo(100m);
        order.Total.Should().BePositive();
        (-order.Total).Should().BeNegative();
        order.Total.Should().BeInRange(0m, 100m);
        order.Should().BeOfType<Order>();
        order.Should().BeAssignableTo<object>();
        order.Lines.Count.Should().BeGreaterThanOrEqualTo(0);
        order.Status.Should();
        var subject = order.Should().Subject;
        subject.Should().NotBeNull();
    }

    [Theory]
    [MemberData(nameof(Totals))]
    public async Task ThrowingChecks(decimal total)
    {
        var act = () => _service.Refund("o-1", total);
        act.Should().Throw<InvalidOperationException>().WithMessage("*refund*").WithInnerException<IOException>();
        act.Should().ThrowExactly<InvalidOperationException>().Where(e => e.Data.Count == 0);
        await _service.Invoking(s => s.RefundAsync("o-1", total)).Should().ThrowAsync<InvalidOperationException>();
        await _service.Invoking(s => s.RefundAsync("o-2", total)).Should().ThrowExactlyAsync<ArgumentException>().WithParameterName("id");
        _service.Invoking(s => s.Refund("o-3", total)).Should().NotThrow();
        await _service.Awaiting(s => s.RefundAsync("o-4", total)).Should().NotThrowAsync();
        _service.Invoking(s => s.RefundAsync("o-5", total)).Should().ThrowAsync<Exception>();
    }

    [Theory]
    [ClassData(typeof(RegionData))]
    public void ShouldlyChecks(string region)
    {
        Environment.SetEnvironmentVariable("SHOP_REGION", region);
        var price = _pricing.For("backpack");
        price.ShouldBe(29.99m);
        price.ShouldNotBe(0m);
        _pricing.IsOpen.ShouldBeTrue();
        _pricing.IsClosed.ShouldBeFalse();
        _pricing.Discount.ShouldBeNull();
        _pricing.Currency.ShouldNotBeNull();
        _pricing.Regions.ShouldContain(region);
        _pricing.Errors.ShouldBeEmpty();
        price.ShouldBeGreaterThan(1m);
        price.ShouldBeGreaterThanOrEqualTo(1m);
        Should.Throw<ArgumentException>(() => _pricing.For(""));
        Action bad = () => _pricing.For(null!);
        bad.ShouldThrow<ArgumentNullException>();
        price.ShouldBeInRange(1m, 50m);
        Environment.SetEnvironmentVariable("SHOP_CURRENCY", "EUR");
    }

    [SkippableFact]
    public async Task ApiChecks()
    {
        Skip.If(Environment.GetEnvironmentVariable("CI") is null, "needs the test API");
        var created = await _client.PostAsJsonAsync("/orders", new { sku = "backpack" });
        created.EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var updated = await _client.PutAsJsonAsync("/orders/1", new { quantity = 2 });
        Assert.Equal(200, (int)updated.StatusCode);
        await _client.PatchAsync("/orders/1", null);
        await _client.PutAsync("/orders/1", null);
        var order = await _client.GetFromJsonAsync<Order>("/orders/1");
        Assert.NotNull(order);
        var missing = await _client.GetAsync("/orders/404");
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        await _client.DeleteAsync("/orders/1");
        var codes = new[] { HttpStatusCode.OK, HttpStatusCode.NoContent, HttpStatusCode.BadRequest, HttpStatusCode.Unauthorized, HttpStatusCode.Forbidden, HttpStatusCode.Conflict, HttpStatusCode.InternalServerError };
        Assert.Contains(missing.StatusCode, codes);
    }

    [SkippableTheory]
    [InlineData("EU")]
    public void Skips(string region)
    {
        Skip.IfNot(region == "EU", "EU only");
        Assert.Equal("EU", region);
    }

    [Fact(Skip = "pricing rules change in v2")]
    public void Skipped() => Assert.Equal(1, _pricing.Version);

    [Fact(Skip = "needs a database", SkipUnless = nameof(HasDatabase))]
    public void SkippedUnless() => Assert.True(_orders.IsConnected);

    [Fact(Skip = "slow on CI", SkipWhen = nameof(OnCi))]
    public void SkippedWhen() => Assert.True(_orders.IsConnected);

    [Fact]
    public void SkipsInTheBody()
    {
        Assert.Skip("not in this version");
        Assert.SkipWhen(_orders.IsConnected, "no database");
        Assert.SkipUnless(_orders.IsConnected, "no database");
    }

    [Fact]
    public Task SnapshotOnly() => Verifier.Verify(_service.Place("c-1"));

    [Fact]
    public async Task SnapshotWithText()
    {
        await Verify(_service.Place("c-2").ToString());
        await VerifyJson("{\"id\":\"o-1\"}");
        Assert.Fail("not finished");
    }

    private static bool HasDatabase => false;
    private static bool OnCi => true;
}
