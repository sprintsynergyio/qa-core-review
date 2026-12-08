package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import io.mockk.every
import io.mockk.mockk

class PricesSpec : FunSpec({
    test("reads the price") {
        val table = mockk<PriceTable>()
        every { table.lookup("apple") } returns 99
        Prices(table).of("apple") shouldBe 99
    }
})
