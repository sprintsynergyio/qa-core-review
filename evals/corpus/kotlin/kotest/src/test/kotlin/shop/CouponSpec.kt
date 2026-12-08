package shop

import io.kotest.assertions.throwables.shouldThrow
import io.kotest.core.spec.style.FreeSpec
import io.kotest.matchers.shouldBe

class CouponSpec : FreeSpec({
    "a coupon" - {
        "applies 10 percent off" {
            Coupon("SAVE10").applyTo(100.0) shouldBe 90.0
        }

        "applies 20 percent off" {
            Coupon("SAVE20").applyTo(100.0) shouldBe 80.0
        }

        "!stacks with a second coupon" {
            Coupon("SAVE10").stack(Coupon("SAVE20")).applyTo(100.0) shouldBe 72.0
        }
    }

    "f:an expired coupon" - {
        "is rejected" {
            shouldThrow<CouponExpiredException> { Coupon("OLD5").applyTo(10.0) }
        }
    }
})
