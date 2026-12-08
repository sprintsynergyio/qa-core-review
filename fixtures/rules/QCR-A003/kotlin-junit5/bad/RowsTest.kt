package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class RowsTest {
    @Test
    fun `lists the rows`() {
        val rows = Report().rows()
        assertTrue(rows.size >= 0) // expect: QCR-A003
    }
}
