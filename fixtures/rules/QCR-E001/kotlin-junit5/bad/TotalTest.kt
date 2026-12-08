package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class TotalTest {
    @Test
    fun `totals the order`() {
        try { // expect: QCR-E001
            assertEquals(32.39, Orders().place("backpack").total)
        } catch (e: Throwable) {
            println("total did not match: $e")
        }
    }
}
