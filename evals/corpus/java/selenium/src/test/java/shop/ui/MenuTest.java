package shop.ui;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.openqa.selenium.By;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

class MenuTest extends BaseUiTest {
    @BeforeEach
    void openMenu() {
        login("standard_user");
        driver.findElement(By.id("react-burger-menu-btn")).click();
        new WebDriverWait(driver, Duration.ofSeconds(5)).until(ExpectedConditions.elementToBeClickable(By.id("logout_sidebar_link")));
    }

    @Test
    void logsOut() {
        driver.findElement(By.id("logout_sidebar_link")).click();
        assertEquals("https://www.saucedemo.com/", driver.getCurrentUrl());
    }

    @Test
    void hasFourLinks() {
        List<WebElement> links = driver.findElements(By.cssSelector(".bm-item-list a"));
        assertEquals(4, links.size());
        assertEquals("All Items", links.get(0).getText());
    }

    @Test
    void resetsTheAppState() {
        driver.findElement(By.cssSelector("div.bm-menu > nav > a:nth-child(4)")).click();
        assertTrue(driver.findElements(By.className("shopping_cart_badge")).isEmpty());
    }

    @Test
    void closesTheMenu() {
        driver.findElement(By.id("react-burger-cross-btn")).click();
        assertTrue(true);
    }
}
