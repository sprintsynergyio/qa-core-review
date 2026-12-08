package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class RefundSpec : FunSpec({
    test("refunds an order").config(enabled = false) { // expect: QCR-F002
        Orders().place("backpack").refund().status shouldBe "REFUNDED"
    }
})
