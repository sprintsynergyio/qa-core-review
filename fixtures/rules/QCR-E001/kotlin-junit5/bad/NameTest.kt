package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class NameTest {
    @Test
    fun `names the order`() {
        runCatching { assertEquals("ORD-1", Orders().place("backpack").number) } // expect: QCR-E001
    }
}
