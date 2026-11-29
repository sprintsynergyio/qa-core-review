package shop.ui;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.openqa.selenium.By;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

class LoginTest extends BaseUiTest {
    @Test
    void validUserLogsIn() throws InterruptedException {
        login("standard_user");
        Thread.sleep(3000);
        assertTrue(driver.getCurrentUrl().contains("inventory"));
    }

    @Test
    void lockedOutUserSeesAnError() {
        login("locked_out_user");
        WebElement error = new WebDriverWait(driver, Duration.ofSeconds(10))
            .until(ExpectedConditions.visibilityOfElementLocated(By.cssSelector("[data-test='error']")));
        assertTrue(error.getText().contains("locked out"));
    }

    @Test
    void loginButtonIsThere() {
        WebElement button = driver.findElement(By.id("login-button"));
        assertNotNull(button);
    }

    @Test
    void emptyFormShowsAnError() {
        driver.findElement(By.id("login-button")).click();
        assertEquals("Epic sadface: Username is required", driver.findElement(By.cssSelector("[data-test='error']")).getText());
    }
}
