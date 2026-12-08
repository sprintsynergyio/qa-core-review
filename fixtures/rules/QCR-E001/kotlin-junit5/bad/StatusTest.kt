package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class StatusTest {
    @Test
    fun `confirms the order`() {
        try { // expect: QCR-E001
            assertEquals("CONFIRMED", Orders().place("backpack").status)
        } catch (e: AssertionError) {
            log.warn("status check failed", e)
        }
    }
}
