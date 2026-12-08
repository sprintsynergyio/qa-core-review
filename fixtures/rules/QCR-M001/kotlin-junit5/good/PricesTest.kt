package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import io.mockk.every
import io.mockk.mockk

class PricesTest {
    @Test
    fun `reads the price`() {
        val table = mockk<PriceTable>()
        every { table.lookup("apple") } returns 99
        assertEquals(99, Prices(table).of("apple"))
    }
}
