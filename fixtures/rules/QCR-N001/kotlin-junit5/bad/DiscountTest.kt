package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class DiscountTest { // expect: QCR-N001
    @Test
    fun `applies 10 percent off`() {
        assertEquals(90.0, applyDiscount(100.0, "SAVE10"))
    }

    @Test
    fun `applies 20 percent off`() {
        assertEquals(80.0, applyDiscount(100.0, "SAVE20"))
    }
}
