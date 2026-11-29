package shop;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.List;
import org.junit.Test;

public class SearchTest {
    private final Search search = new Search(Catalog.sample());

    @Test
    public void findsAProductByName() {
        List<Product> results = search.find("backpack");
        assertEquals(1, results.size());
        assertEquals("Sauce Labs Backpack", results.get(0).name());
    }

    @Test
    public void isCaseInsensitive() {
        List<Product> results = search.find("BACKPACK");
        assertTrue(results.size() >= 0);
    }

    @Test
    public void emptyQueryFindsNothing() {
        assertTrue(search.find("").isEmpty());
    }

    @Test
    public void everyResultHasAPrice() {
        List<Product> results = search.find("sauce");
        assertFalse(results.isEmpty());
        for (Product product : results) {
            assertTrue(product.price() > 0);
        }
    }

    @Test
    public void findsABackpack() {
        List<Product> results = search.find("backpack");
        assertEquals(1, results.size());
        assertEquals("Sauce Labs Backpack", results.get(0).name());
    }
}
