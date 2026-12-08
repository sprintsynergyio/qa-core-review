package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlin.test.assertNotNull
import org.openqa.selenium.By
import org.openqa.selenium.WebElement

class CheckoutTest {
    private val driver = Browsers.shared()

    @Test
    fun `shows the checkout button`() {
        val button: WebElement = driver.findElement(By.id("checkout"))
        assertNotNull(button) // expect: QCR-A003
    }
}
