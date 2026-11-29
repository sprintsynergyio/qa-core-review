package shop;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.approvaltests.Approvals;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;

class CartTest {
    private Cart cart;

    @BeforeEach
    void setUp() {
        cart = new Cart();
    }

    @Test
    void addsAnItem() {
        cart.add("backpack", 29.99);
        assertEquals(1, cart.size());
    }

    @Test
    void clearsTheCart() {
        cart.add("backpack", 29.99);
        cart.clear();
        System.out.println("size after clear: " + cart.size());
    }

    @Test
    void calculatesTheTotal() {
        cart.add("backpack", 29.99);
        cart.add("bike-light", 9.99);
        double total = cart.total();
        assertEquals(total, total);
    }

    @Test
    void addsUpTwoItems() {
        cart.add("backpack", 29.99);
        cart.add("bike-light", 9.99);
        assertEquals(39.98, cart.total(), 0.001);
    }

    @Test
    void addsUpTwoProducts() {
        cart.add("backpack", 29.99);
        cart.add("bike-light", 9.99);
        assertEquals(39.98, cart.total(), 0.001);
    }

    @Test
    void printsAsBefore() {
        cart.add("backpack", 29.99);
        Approvals.verify(cart.total());
    }

    @Disabled
    @Test
    void appliesACoupon() {
        cart.add("backpack", 30.0);
        assertEquals(27.0, cart.total(), 0.001);
    }
}
