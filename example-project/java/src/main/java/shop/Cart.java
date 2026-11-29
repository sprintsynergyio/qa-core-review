package shop;

import java.util.ArrayList;
import java.util.List;

public class Cart {
    private final List<Double> prices = new ArrayList<>();

    public void add(String sku, double price) {
        if (price < 0) {
            throw new IllegalArgumentException("price must not be negative");
        }
        prices.add(price);
    }

    public void clear() {
        prices.clear();
    }

    public int size() {
        return prices.size();
    }

    public double total() {
        return prices.stream().mapToDouble(Double::doubleValue).sum();
    }
}
