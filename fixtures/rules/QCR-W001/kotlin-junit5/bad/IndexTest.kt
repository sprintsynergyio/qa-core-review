package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import java.util.concurrent.TimeUnit

class IndexTest {
    @Test
    fun `indexes the order`() {
        Orders().place("backpack")
        TimeUnit.SECONDS.sleep(2) // expect: QCR-W001
        assertEquals(1, Search().count("backpack"))
    }
}
