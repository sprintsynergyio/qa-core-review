package shop

import io.kotest.core.spec.style.StringSpec
import io.kotest.matchers.shouldBe

class CartSpec : StringSpec({
    "adds an item" { Cart().add("apple").size shouldBe 1 }
    "an empty cart totals zero" { Cart().total shouldBe 0.0 }
})
