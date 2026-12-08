package shop

import io.kotest.assertions.throwables.shouldThrow
import io.kotest.core.spec.style.DescribeSpec
import io.kotest.matchers.ints.shouldBeLessThanOrEqual
import io.kotest.matchers.shouldBe

class ShippingSpec : DescribeSpec({
    val calculator = ShippingCalculator(freeFrom = 50.0)

    describe("shipping cost") {
        it("is free from 50 dollars") {
            calculator.costFor(total = 50.0, country = "US") shouldBe 0.0
        }

        it("is 5 dollars below 50 dollars") {
            calculator.costFor(total = 49.99, country = "US") shouldBe 5.0
        }

        fit("adds 10 dollars abroad") {
            calculator.costFor(total = 20.0, country = "DE") shouldBe 15.0
        }

        it("rejects an unknown country") {
            shouldThrow<IllegalArgumentException> { calculator.costFor(total = 20.0, country = "XX") }
        }
    }

    describe("delivery date") {
        it("is two days for express") {
            calculator.deliveryDays(express = true) shouldBe 2
        }

        it("is five days by default") {
            calculator.deliveryDays(express = false) shouldBe 5
        }

        it("never takes more than ten days") {
            calculator.deliveryDays(express = false, remote = true) shouldBeLessThanOrEqual 10
        }
    }
})
