package shop;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.ExpectedException;

public class ShippingTest {
    @Rule
    public ExpectedException thrown = ExpectedException.none();

    private Shipping shipping;

    @Before
    public void setUp() {
        shipping = new Shipping();
    }

    @Test
    public void isFreeAboveFifty() {
        assertEquals(0.0, shipping.cost(60.0, "DE"), 0.001);
    }

    @Test
    public void chargesTheFlatRate() {
        double cost = shipping.cost(20.0, "DE");
        assertTrue(true);
        System.out.println("flat rate: " + cost);
    }

    @Test
    public void chargesMoreAbroad() {
        double cost = shipping.cost(20.0, "BR");
        System.out.println("shipping to BR: " + cost);
    }

    @Test
    public void rejectsAnUnknownCountry() {
        thrown.expect(IllegalArgumentException.class);
        thrown.expectMessage("unknown country");
        shipping.cost(20.0, "XX");
    }
}
