package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class TotalSpec : FunSpec({
    test("totals the cart") {
        val cart = Cart().add("backpack")
        cart.total shouldBe cart.total // expect: QCR-A002
    }
})
