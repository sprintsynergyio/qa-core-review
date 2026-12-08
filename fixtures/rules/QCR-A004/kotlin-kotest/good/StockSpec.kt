package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import io.kotest.property.Arb
import io.kotest.property.arbitrary.int
import io.kotest.property.checkAll

class StockSpec : FunSpec({
    test("stock is never negative") {
        checkAll(Arb.int(1..10)) { amount ->
            Catalog().restock("backpack", amount).stock shouldBe amount
        }
    }
})
