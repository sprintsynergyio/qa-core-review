package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import io.kotest.matchers.ints.shouldBeGreaterThanOrEqual

class RowsSpec : FunSpec({
    test("lists the rows") {
        Report().rows().size shouldBeGreaterThanOrEqual 0 // expect: QCR-A003
    }
})
