package shop

import io.kotest.core.spec.style.DescribeSpec
import io.kotest.matchers.shouldBe

class OrderSpec : DescribeSpec({
    describe("an order") {
        fit("is placed") { // expect: QCR-F001
            Orders().place("backpack").status shouldBe "NEW"
        }
    }
    fdescribe("a paid order") { // expect: QCR-F001
        it("is confirmed") {
            Orders().place("bike-light").pay().status shouldBe "CONFIRMED"
        }
    }
})
