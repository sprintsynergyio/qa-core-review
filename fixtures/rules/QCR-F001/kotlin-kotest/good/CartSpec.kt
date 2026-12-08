package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class CartSpec : FunSpec({
    test("adds an item") {
        Cart().add("backpack").size shouldBe 1
    }

    test("removes an item") {
        Cart().add("backpack").remove("backpack").size shouldBe 0
    }
})
