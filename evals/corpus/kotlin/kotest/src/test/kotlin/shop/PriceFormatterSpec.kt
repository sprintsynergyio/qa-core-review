package shop

import io.kotest.assertions.throwables.shouldThrow
import io.kotest.core.spec.style.ShouldSpec
import io.kotest.data.forAll
import io.kotest.data.row
import io.kotest.datatest.withData
import io.kotest.matchers.shouldBe
import io.kotest.matchers.string.shouldStartWith

class PriceFormatterSpec : ShouldSpec({
    val formatter = PriceFormatter(currency = "USD")

    should("format a whole number") {
        formatter.format(30.0) shouldBe "$30.00"
    }

    should("format values from a table") {
        forAll(
            row(0.0, "$0.00"),
            row(0.5, "$0.50"),
            row(19.999, "$20.00"),
        ) { value, text ->
            formatter.format(value) shouldBe text
        }
    }

    context("currencies") {
        withData("USD", "EUR", "GBP") { code ->
            PriceFormatter(currency = code).format(1.0) shouldStartWith PriceFormatter.symbolOf(code)
        }
    }

    should("format thousands") {
        val text = formatter.format(1234567.5)
        text shouldBe "$1,234,567.50"
    }

    xshould("format negative amounts") {
        formatter.format(-5.0) shouldBe "-$5.00"
    }

    should("reject NaN") {
        shouldThrow<IllegalArgumentException> { formatter.format(Double.NaN) }
    }
})
