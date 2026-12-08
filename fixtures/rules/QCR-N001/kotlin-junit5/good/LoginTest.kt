package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.junit.jupiter.api.Nested

class LoginTest {
    @Nested
    inner class `with passwords` {
        @Test
        fun `logs in the standard user`() {
            assertTrue(Login().submit("standard_user", "secret_sauce").active)
        }

        @Test
        fun `rejects a wrong password`() {
            assertTrue(!Login().submit("standard_user", "nope").active)
        }
    }
}
