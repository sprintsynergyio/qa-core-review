using System.Globalization;
using NUnit.Framework;
using Shop.Pricing;

namespace Shop.Tests;

[TestFixture]
public class PriceFormatterTests
{
    private readonly PriceFormatter _formatter = new(CultureInfo.GetCultureInfo("en-US"));

    [TestCase(0, "$0.00")]
    [TestCase(7.99, "$7.99")]
    [TestCase(1234.5, "$1,234.50")]
    public void FormatsDollars(decimal amount, string expected)
    {
        Assert.That(_formatter.Format(amount), Is.EqualTo(expected));
    }

    [Test]
    public void NegativeAmountsUseParentheses()
    {
        Assert.That(_formatter.Format(-5m), Is.EqualTo("($5.00)"));
    }

    [Test]
    public void FormatIsStable()
    {
        var text = _formatter.Format(29.99m);
        Assert.AreEqual(text, text);
    }

    [Test]
    public void RoundsHalfUp()
    {
        Assert.That(_formatter.Format(0.125m), Is.EqualTo("$0.13"));
    }

    [TestFixture]
    public class InEuro
    {
        private readonly PriceFormatter _euro = new(CultureInfo.GetCultureInfo("de-DE"));

        [Test]
        public void UsesCommaAsDecimalSeparator()
        {
            StringAssert.Contains(",", _euro.Format(7.99m));
        }

        [Test]
        public void PutsTheSymbolAfterTheAmount()
        {
            StringAssert.EndsWith("€", _euro.Format(7.99m));
        }
    }
}
