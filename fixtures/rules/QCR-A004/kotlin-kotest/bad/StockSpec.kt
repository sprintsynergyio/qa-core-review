package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import io.kotest.matchers.ints.shouldBeGreaterThanOrEqual

class StockSpec : FunSpec({
    test("stock is never negative") {
        for (item in Catalog().items()) {
            item.stock shouldBeGreaterThanOrEqual 0 // expect: QCR-A004
        }
    }
})
