package shop

import io.kotest.core.spec.style.StringSpec
import io.kotest.matchers.shouldBe

class CartSpec : StringSpec({ // expect: QCR-N001
    "adds an item" { Cart().add("apple").size shouldBe 1 }
    "totals the cart" { Cart().add("apple").total shouldBe 0.5 }
})
