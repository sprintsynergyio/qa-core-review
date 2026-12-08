// qa-core-review-disable QCR-A001 // expect: QCR-X002
package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class MenuTest {
    @Test // expect: QCR-A001
    fun `opens the menu`() {
        Menu().open()
    }
}
