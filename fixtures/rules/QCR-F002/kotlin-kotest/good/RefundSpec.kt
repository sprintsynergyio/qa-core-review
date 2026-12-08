package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class RefundSpec : FunSpec({
    test("refunds an order").config(enabledIf = { System.getenv("PAYMENTS_URL") != null }) {
        Orders().place("backpack").refund().status shouldBe "REFUNDED"
    }
})
