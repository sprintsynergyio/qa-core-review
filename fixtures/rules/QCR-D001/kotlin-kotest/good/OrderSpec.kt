package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class OrderSpec : FunSpec({
    test("places an order") {
        val order = Orders().place("bike-light")
        order.status shouldBe "NEW"
    }

    test("pays an order") {
        val order = Orders().place("bike-light").pay()
        order.status shouldBe "PAID"
    }
})
