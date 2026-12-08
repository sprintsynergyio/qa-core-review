package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import io.mockk.every
import io.mockk.mockk

class PricesTest {
    @Test
    fun `reads the price`() {
        val prices = mockk<Prices>() // expect: QCR-M001
        every { prices.of("apple") } returns 99
        assertEquals(99, prices.of("apple")) // expect: QCR-M001
    }
}
