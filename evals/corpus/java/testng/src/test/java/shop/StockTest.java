package shop;

import static org.testng.Assert.assertEquals;
import static org.testng.Assert.assertThrows;
import static org.testng.Assert.assertTrue;

import java.util.Map;
import org.testng.annotations.AfterClass;
import org.testng.annotations.BeforeClass;
import org.testng.annotations.Test;

public class StockTest {
    private Stock stock;

    @BeforeClass
    public void load() {
        System.setProperty("shop.warehouse", "berlin");
        stock = Stock.of(Map.of("backpack", 3, "bike-light", 0));
    }

    @AfterClass(alwaysRun = true)
    public void reset() {
        System.clearProperty("shop.warehouse");
    }

    @Test
    public void reservingReducesTheStock() {
        stock.reserve("backpack", 1);
        assertEquals(stock.available("backpack"), 2);
    }

    @Test
    public void cannotReserveASoldOutProduct() {
        assertThrows(OutOfStockException.class, () -> stock.reserve("bike-light", 1));
    }

    @Test
    public void soldOutProductsHaveNoStock() {
        for (String sku : stock.soldOut()) {
            assertEquals(stock.available(sku), 0);
        }
    }

    @Test
    public void usesTheWarehouseFromTheProperty() throws InterruptedException {
        Thread.sleep(500);
        assertTrue(stock.warehouse().equals("berlin"));
    }
}
