// qa-core-review-disable QCR-A001 -- smoke tests that only check that nothing throws
package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class MenuTest {
    @Test
    fun `opens the menu`() {
        Menu().open()
    }
}
