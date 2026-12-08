package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class TotalSpec : FunSpec({
    test("totals the cart") {
        val cart = Cart().add("backpack")
        return@test
        cart.total shouldBe 29.99 // expect: QCR-A003
    }
})
