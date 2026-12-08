package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class RowsTest {
    @Test
    fun `lists the rows`() {
        val rows = Report().rows()
        assertEquals(3, rows.size)
    }
}
