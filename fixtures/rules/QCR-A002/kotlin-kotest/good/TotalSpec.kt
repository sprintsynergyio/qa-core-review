package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class TotalSpec : FunSpec({
    test("totals the cart") {
        Cart().add("backpack").total shouldBe 29.99
    }
})
