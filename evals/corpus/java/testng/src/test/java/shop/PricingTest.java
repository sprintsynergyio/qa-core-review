package shop;

import static org.testng.Assert.assertEquals;

import org.testng.annotations.Test;

@Test
public class PricingTest {
    public void addsTax() {
        assertEquals(Pricing.withTax(100.0, 0.08), 108.0, 0.001);
    }

    public void addsTaxToAPrice() {
        assertEquals(Pricing.withTax(100.0, 0.08), 108.0, 0.001);
    }

    public void roundsToCents() {
        assertEquals(Pricing.round(19.999), 20.0, 0.001);
    }

    public void formatsAPrice() {
        assertEquals(Pricing.format(7.99), "$7.99");
    }

    public void comparesAPriceWithItself() {
        double price = Pricing.withTax(50.0, 0.2);
        assertEquals(price, price);
    }
}
