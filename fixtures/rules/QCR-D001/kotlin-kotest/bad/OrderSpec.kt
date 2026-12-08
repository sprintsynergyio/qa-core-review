package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class OrderSpec : FunSpec({
    context("orders") {
        test("places an order") {
            val order = Orders().place("backpack")
            order.status shouldBe "NEW"
        }
    }

    context("more orders") {
        test("places another order") { // expect: QCR-D001
            val order = Orders().place("backpack")
            order.status shouldBe "NEW"
        }
    }
})
