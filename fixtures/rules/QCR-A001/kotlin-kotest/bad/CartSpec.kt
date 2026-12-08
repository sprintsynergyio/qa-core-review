package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class CartSpec : FunSpec({
    test("adds an item") { // expect: QCR-A001
        val cart = Cart()
        cart.add("backpack")
    }
})
