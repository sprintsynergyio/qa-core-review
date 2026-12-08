package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import java.time.Duration
import org.awaitility.Awaitility.await

class IndexTest {
    @Test
    fun `indexes the order`() {
        Orders().place("backpack")
        await().atMost(Duration.ofSeconds(5)).until { Search().count("backpack") == 1 }
        assertEquals(1, Search().count("backpack"))
    }
}
