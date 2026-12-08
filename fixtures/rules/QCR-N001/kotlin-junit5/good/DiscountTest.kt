package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.junit.jupiter.api.assertThrows

class DiscountTest {
    @Test
    fun `applies 10 percent off`() {
        assertEquals(90.0, applyDiscount(100.0, "SAVE10"))
    }

    @Test
    fun `rejects an unknown code`() {
        assertThrows<IllegalArgumentException> { applyDiscount(100.0, "NOPE") }
    }
}
