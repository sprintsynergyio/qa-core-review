package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class TotalSpec : FunSpec({
    test("totals the order") {
        Orders().place("backpack").total shouldBe 32.39
    }
})
