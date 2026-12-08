package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class NameSpec : FunSpec({
    test("names the owner") {
        val cart = Cart()
        cart.owner = "ana"
        cart.owner shouldBe "ana"
    }
})
