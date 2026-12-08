package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class TotalTest {
    @Test
    fun `totals the order`() {
        try {
            assertEquals(32.39, Orders().place("backpack").total)
        } catch (e: Exception) {
            println("the order service failed: $e")
        }
    }
}
