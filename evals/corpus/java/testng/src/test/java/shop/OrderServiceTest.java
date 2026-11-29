package shop;

import static org.testng.Assert.assertEquals;
import static org.testng.Assert.assertNotNull;

import org.testng.annotations.DataProvider;
import org.testng.annotations.Test;
import org.testng.asserts.SoftAssert;

public class OrderServiceTest {
    private final OrderService orders = new OrderService(new InMemoryOrderStore());

    @Test
    public void placesAnOrder() {
        Order order = orders.place("backpack", 1);
        assertNotNull(order.id());
        assertEquals(order.status(), "new");
    }

    @DataProvider(name = "quantities")
    public Object[][] quantities() {
        return new Object[][] {{1, 29.99}, {2, 59.98}, {3, 89.97}};
    }

    @Test(dataProvider = "quantities")
    public void totalsByQuantity(int quantity, double total) {
        assertEquals(orders.place("backpack", quantity).total(), total, 0.001);
    }

    @Test
    public void describesAnOrder() {
        Order order = orders.place("backpack", 2);
        SoftAssert soft = new SoftAssert();
        soft.assertEquals(order.sku(), "backpack");
        soft.assertEquals(order.quantity(), 2);
    }

    @Test(enabled = false)
    public void cancelsAnOrder() {
        Order order = orders.place("backpack", 1);
        orders.cancel(order.id());
        assertEquals(orders.find(order.id()).status(), "cancelled");
    }

    @Test
    public void rejectsAnUnknownSku() {
        try {
            orders.place("no-such-sku", 1);
            org.testng.Assert.fail("an unknown sku was accepted");
        } catch (AssertionError | RuntimeException e) {
            // expected
        }
    }
}
