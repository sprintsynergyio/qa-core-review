package shop;

import static org.junit.jupiter.api.Assertions.assertTrue;

public class Orders {
    private double total;
    private boolean receipt;

    public void create(int quantity) {
        total = quantity * 2.5;
    }

    public void pay(int euros) {
        receipt = euros > 0;
    }

    public double total() {
        return total;
    }

    public void checkReceipt() {
        assertTrue(receipt);
    }
}
