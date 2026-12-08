package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class CartSpec : FunSpec({
    test("adds an item") {
        val cart = Cart()
        cart.add("backpack")
        cart.size shouldBe 1
    }
})
