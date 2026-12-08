package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import io.kotest.matchers.collections.shouldContain

class CartSpec : FunSpec({
    test("adds an item") {
        Cart().add("backpack").items shouldContain "backpack"
    }
})
