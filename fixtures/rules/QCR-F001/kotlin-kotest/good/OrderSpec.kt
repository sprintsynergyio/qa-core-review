package shop

import io.kotest.core.spec.style.DescribeSpec
import io.kotest.matchers.shouldBe

class OrderSpec : DescribeSpec({
    describe("an order") {
        it("is placed") {
            Orders().place("backpack").status shouldBe "NEW"
        }
    }
    describe("a paid order") {
        it("is confirmed") {
            Orders().place("bike-light").pay().status shouldBe "CONFIRMED"
        }
    }
})
