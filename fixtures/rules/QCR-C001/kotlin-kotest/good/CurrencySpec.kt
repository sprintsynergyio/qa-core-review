package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class CurrencySpec : FunSpec({
    afterTest {
        System.clearProperty("shop.currency")
    }

    test("uses euros") {
        System.setProperty("shop.currency", "EUR")
        Prices.currency("apple") shouldBe "EUR"
    }
})
