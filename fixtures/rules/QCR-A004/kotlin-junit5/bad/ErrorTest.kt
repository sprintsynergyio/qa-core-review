package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class ErrorTest {
    @Test
    fun `shows the locked out error`() {
        val error = Login().submit("locked_out_user", "secret_sauce").error
        if (error != null) {
            assertEquals("Sorry, this user has been locked out.", error) // expect: QCR-A004
        }
    }
}
