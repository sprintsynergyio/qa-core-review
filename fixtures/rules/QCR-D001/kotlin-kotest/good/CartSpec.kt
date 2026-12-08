package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import io.kotest.datatest.withData

class CartSpec : FunSpec({
    context("adds a fruit") {
        withData("apple", "pear") { name ->
            val cart = Cart().add(name)
            cart.size shouldBe 1
        }
    }
})
