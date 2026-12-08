package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals

class PriceFormatterTest {
    private val formatter = PriceFormatter(currency = "USD")

    @Test
    fun `formats a whole number`() {
        val text = formatter.format(30.0)
        assertEquals("$30.00", text)
    }

    @Test
    fun `formats cents`() {
        val text = formatter.format(7.99)
        assertEquals("$7.99", text)
    }

    @Test
    fun `formats cents correctly`() {
        val text = formatter.format(7.99)
        assertEquals("$7.99", text)
    }

    @Test
    fun `formats thousands with a separator`() {
        val text = formatter.format(1234567.5)
        assertEquals("$1,234,567.50", text)
    }

    @Test
    fun `rounds half up`() {
        assertEquals("$20.00", formatter.format(19.995))
    }
}
