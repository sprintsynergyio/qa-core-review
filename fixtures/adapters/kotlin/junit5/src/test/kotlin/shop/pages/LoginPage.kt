package shop.pages

import org.openqa.selenium.By
import org.openqa.selenium.WebDriver
import kotlin.test.assertEquals

class LoginPage(private val driver: WebDriver) {
    fun logIn(user: String) {
        driver.findElement(By.id("user-name")).sendKeys(user)
        driver.findElement(By.id("login-button")).click()
    }

    fun assertLoggedIn() {
        assertEquals("Products", driver.findElement(By.className("title")).text)
    }
}
