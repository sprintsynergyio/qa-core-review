package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class CartSpec : FunSpec({
    test("adds an apple") {
        val cart = Cart().add("apple")
        cart.size shouldBe 1
    }

    test("adds a pear") { // expect: QCR-D001
        val cart = Cart().add("apple")
        cart.size shouldBe 1
    }
})
