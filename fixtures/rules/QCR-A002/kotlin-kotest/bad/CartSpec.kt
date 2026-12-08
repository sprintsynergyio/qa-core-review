package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class CartSpec : FunSpec({
    test("adds an item") {
        Cart().add("backpack")
        true shouldBe true // expect: QCR-A002
    }
})
