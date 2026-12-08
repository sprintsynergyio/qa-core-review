package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class CurrencySpec : FunSpec({
    test("uses euros") {
        System.setProperty("shop.currency", "EUR") // expect: QCR-C001
        Prices.currency() shouldBe "EUR"
    }
})
