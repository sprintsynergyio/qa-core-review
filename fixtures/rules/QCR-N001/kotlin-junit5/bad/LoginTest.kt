package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.junit.jupiter.api.Nested

class LoginTest {
    @Nested // expect: QCR-N001
    inner class `with good passwords` {
        @Test
        fun `logs in the standard user`() {
            assertTrue(Login().submit("standard_user", "secret_sauce").active)
        }

        @Test
        fun `logs in the visual user`() {
            assertTrue(Login().submit("visual_user", "secret_sauce").active)
        }
    }
}
