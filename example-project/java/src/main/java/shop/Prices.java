package shop;

public class Prices {
    public int of(String sku) {
        return "backpack".equals(sku) ? 2999 : 999;
    }
}
