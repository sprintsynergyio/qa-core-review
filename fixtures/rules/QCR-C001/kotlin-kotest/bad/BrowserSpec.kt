package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import org.openqa.selenium.chrome.ChromeDriver

class BrowserSpec : FunSpec({
    val driver = ChromeDriver() // expect: QCR-C001

    test("shows the login page") {
        driver.get("https://www.saucedemo.com")
        driver.title shouldBe "Swag Labs"
    }
})
