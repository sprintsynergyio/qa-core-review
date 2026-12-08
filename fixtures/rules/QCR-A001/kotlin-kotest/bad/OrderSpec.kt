package shop

import io.kotest.core.spec.style.DescribeSpec

class OrderSpec : DescribeSpec({
    describe("an order") {
        it("is placed") { // expect: QCR-A001
            Orders().place("backpack").confirm()
        }
    }
})
