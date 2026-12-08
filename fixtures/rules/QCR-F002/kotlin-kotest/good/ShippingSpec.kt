package shop

import io.kotest.core.spec.style.StringSpec
import io.kotest.matchers.shouldBe

class ShippingSpec : StringSpec({
    "ships abroad" {
        Shipping().costFor("DE") shouldBe 15.0
    }
})
