package shop

import io.kotest.core.spec.style.DescribeSpec
import io.kotest.matchers.string.shouldStartWith

class OrderSpec : DescribeSpec({
    describe("an order") {
        it("is placed") {
            Orders().place("backpack").number shouldStartWith "ORD-"
        }
    }
})
