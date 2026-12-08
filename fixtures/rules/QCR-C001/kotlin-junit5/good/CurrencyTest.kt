package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.junit.jupiter.api.AfterEach

class CurrencyTest {
    @AfterEach
    fun clearTheCurrency() {
        System.clearProperty("shop.currency")
    }

    @Test
    fun `uses euros`() {
        System.setProperty("shop.currency", "EUR")
        assertEquals("EUR", Prices.currency("apple"))
    }
}
