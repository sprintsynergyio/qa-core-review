package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import io.kotest.matchers.collections.shouldHaveSize

class RowsSpec : FunSpec({
    test("lists the rows") {
        Report().rows() shouldHaveSize 3
    }
})
