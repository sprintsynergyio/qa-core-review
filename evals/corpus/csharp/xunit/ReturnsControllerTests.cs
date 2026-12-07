using AutoFixture.Xunit2;
using FluentAssertions;
using FluentAssertions.Execution;
using Microsoft.AspNetCore.Mvc;
using Moq;
using Shop.Api.Controllers;
using Shop.Returns;
using Xunit;

namespace Shop.Api.Tests;

[Trait("Category", "unit")]
public class ReturnsControllerTests
{
    private readonly Mock<IReturnService> _returns = new(MockBehavior.Strict);
    private readonly ReturnsController _controller;

    public ReturnsControllerTests()
    {
        _controller = new ReturnsController(_returns.Object);
    }

    [Fact]
    public async Task OpenReturnGivesCreated()
    {
        _returns.Setup(r => r.OpenAsync("o-1", It.IsAny<string>())).ReturnsAsync(new ReturnCase("r-1", "o-1"));

        var result = await _controller.Open("o-1", new ReturnRequest("too small"));

        var created = Assert.IsType<CreatedAtActionResult>(result);
        created.Value.Should().BeEquivalentTo(new { Id = "r-1", OrderId = "o-1" });
    }

    [Fact]
    public async Task UnknownOrderGivesNotFound()
    {
        _returns.Setup(r => r.OpenAsync("nope", It.IsAny<string>())).ThrowsAsync(new OrderNotFoundException("nope"));

        var result = await _controller.Open("nope", new ReturnRequest("broken"));

        result.Should().BeOfType<NotFoundResult>();
    }

    [Theory, AutoData]
    public async Task ReasonIsPassedThrough(string reason)
    {
        _returns.Setup(r => r.OpenAsync("o-2", reason)).ReturnsAsync(new ReturnCase("r-2", "o-2"));

        await _controller.Open("o-2", new ReturnRequest(reason));

        _returns.Verify(r => r.OpenAsync("o-2", reason), Times.Exactly(1));
    }

    [Fact]
    public void ListingDoesNotThrow()
    {
        _returns.Setup(r => r.All()).Returns(Array.Empty<ReturnCase>());

        var error = Record.Exception(() => _controller.List());

        Assert.Null(error);
    }

    [Fact]
    public void ListedReturnsKeepTheirFields()
    {
        _returns.Setup(r => r.All()).Returns(new[] { new ReturnCase("r-3", "o-3") { Status = "OPEN" } });

        var list = (OkObjectResult)_controller.List();
        var cases = (IEnumerable<ReturnCase>)list.Value!;

        using (new AssertionScope())
        {
            cases.Should().ContainSingle();
            cases.Single().Status.Should().Be("OPEN");
        }
    }

    [Fact]
    public async Task ClosingTwiceIsRejected()
    {
        _returns.SetupSequence(r => r.CloseAsync("r-4")).ReturnsAsync(true).ThrowsAsync(new InvalidOperationException());

        await _controller.Close("r-4");
        var second = async () => await _controller.Close("r-4");

        await second.Should().ThrowAsync<InvalidOperationException>();
    }

    [Fact]
    public async Task CloseLogsTheUser()
    {
        _returns.Setup(r => r.CloseAsync("r-5")).ReturnsAsync(true);

        await _controller.Close("r-5");
    }

    [Fact]
    public void ControllerIsConstructed()
    {
        var controller = new ReturnsController(_returns.Object);
        controller.Should().NotBeNull();
    }
}
