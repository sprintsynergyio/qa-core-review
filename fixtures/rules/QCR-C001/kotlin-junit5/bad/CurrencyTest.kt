package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class CurrencyTest {
    @Test
    fun `uses euros`() {
        System.setProperty("shop.currency", "EUR") // expect: QCR-C001
        assertEquals("EUR", Prices.currency())
    }
}
