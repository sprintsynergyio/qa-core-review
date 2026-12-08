package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.openqa.selenium.By

class MenuTest {
    private val driver = Browsers.shared()

    @Test
    fun `opens the menu`() {
        driver.findElement(By.className("bm-burger-button-x7k2q9")).click() // expect: QCR-S001
        driver.findElements(By.className("menu-item"))[2].click() // expect: QCR-S001
        assertTrue(driver.currentUrl!!.contains("saucelabs"))
    }
}
