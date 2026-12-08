package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class DiscountSpec : FunSpec({
    context("applyDiscount") { // expect: QCR-N001
        test("applies 10 percent off") { applyDiscount(100.0, "SAVE10") shouldBe 90.0 }
        test("applies 20 percent off") { applyDiscount(100.0, "SAVE20") shouldBe 80.0 }
    }
})
