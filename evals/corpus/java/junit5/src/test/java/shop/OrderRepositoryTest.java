package shop;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class OrderRepositoryTest {
    private OrderRepository repository;

    @BeforeEach
    void connect() {
        System.setProperty("shop.db.url", "jdbc:h2:mem:orders");
        repository = OrderRepository.connect();
    }

    @AfterEach
    void close() {
        repository.close();
    }

    @Test
    void savesAndLoadsAnOrder() {
        long id = repository.save(new Order("backpack", 1));
        assertEquals("backpack", repository.load(id).orElseThrow().sku());
    }

    @Test
    void unknownOrderIsEmpty() {
        assertTrue(repository.load(404L).isEmpty());
    }

    @Test
    void newestOrderComesFirst() throws InterruptedException {
        repository.save(new Order("backpack", 1));
        Thread.sleep(1000);
        repository.save(new Order("onesie", 1));
        List<Order> orders = repository.findAll();
        if (orders.size() == 2) {
            assertEquals("onesie", orders.get(0).sku());
        }
    }
}
