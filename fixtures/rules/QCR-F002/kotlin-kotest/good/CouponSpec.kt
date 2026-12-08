package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class CouponSpec : FunSpec({
    test("applies a coupon") {
        Cart().add("backpack").apply("SAVE10") shouldBe 9.0
    }
})
