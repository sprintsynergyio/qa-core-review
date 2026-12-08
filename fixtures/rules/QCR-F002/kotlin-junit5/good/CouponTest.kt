package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class CouponTest {
    @Test
    fun `applies a coupon`() {
        assertEquals(9.0, Cart().add("backpack").apply("SAVE10"))
    }
}
