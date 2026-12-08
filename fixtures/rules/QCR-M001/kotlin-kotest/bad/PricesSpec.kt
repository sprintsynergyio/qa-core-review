package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import io.mockk.every
import io.mockk.mockk

class PricesSpec : FunSpec({
    test("reads the price") {
        val prices = mockk<Prices>() // expect: QCR-M001
        every { prices.of("apple") } returns 99
        prices.of("apple") shouldBe 99 // expect: QCR-M001
    }
})
