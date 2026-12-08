package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class CouponSpec : FunSpec({
    xtest("applies a coupon") { // expect: QCR-F002
        Cart().add("backpack").apply("SAVE10") shouldBe 9.0
    }
})
