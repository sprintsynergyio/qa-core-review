package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import io.kotest.assertions.throwables.shouldThrow

class DiscountSpec : FunSpec({
    context("applyDiscount") {
        test("applies 10 percent off") { applyDiscount(100.0, "SAVE10") shouldBe 90.0 }
        test("rejects an unknown code") { shouldThrow<IllegalArgumentException> { applyDiscount(100.0, "NOPE") } }
    }
})
