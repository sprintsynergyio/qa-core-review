package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.openqa.selenium.By

class CheckoutTest {
    private val driver = Browsers.shared()

    @Test
    fun `shows the checkout button`() {
        val button = driver.findElement(By.id("checkout"))
        assertEquals("Checkout", button.text)
    }
}
