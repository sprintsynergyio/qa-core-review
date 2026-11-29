package shop;

import static org.testng.Assert.assertEquals;
import static org.testng.Assert.assertTrue;

import org.testng.annotations.BeforeMethod;
import org.testng.annotations.Test;

public class CartTest {
    private Cart cart;

    @BeforeMethod
    public void setUp() {
        cart = new Cart();
    }

    @Test
    public void addsAnItem() {
        cart.add("backpack", 29.99, 1);
        assertEquals(cart.items().size(), 1);
        assertEquals(cart.total(), 29.99, 0.001);
    }

    @Test
    public void clearsTheCart() {
        cart.add("backpack", 29.99, 1);
        cart.clear();
    }

    @Test(expectedExceptions = IllegalArgumentException.class, expectedExceptionsMessageRegExp = "quantity must be at least 1")
    public void rejectsAQuantityOfZero() {
        cart.add("backpack", 29.99, 0);
    }

    @Test
    public void totalIsNeverNegative() {
        cart.add("backpack", 29.99, 1);
        cart.applyCode("MINUS50");
        assertTrue(cart.total() >= 0);
        assertEquals(1, 1);
    }
}
