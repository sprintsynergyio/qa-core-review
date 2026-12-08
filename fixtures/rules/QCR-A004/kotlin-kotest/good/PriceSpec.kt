package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import io.kotest.matchers.collections.shouldHaveSize

class PriceSpec : FunSpec({
    test("every price is positive") {
        val items = Catalog().items()
        items shouldHaveSize 6
        items.forEach { item -> (item.price > 0) shouldBe true }
    }
})
