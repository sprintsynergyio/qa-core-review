package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class PriceSpec : FunSpec({
    test("every price is positive") {
        Catalog().items().forEach { item ->
            (item.price > 0) shouldBe true // expect: QCR-A004
        }
    }
})
