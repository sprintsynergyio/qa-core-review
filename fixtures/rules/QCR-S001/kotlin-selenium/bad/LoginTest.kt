package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.openqa.selenium.By

class LoginTest {
    private val driver = Browsers.shared()

    @Test
    fun `logs in`() {
        driver.findElement(By.xpath("/html/body/div[1]/div/div[2]/form/input[3]")).click() // expect: QCR-S001
        assertEquals("Products", driver.findElement(By.className("title")).text)
    }
}
