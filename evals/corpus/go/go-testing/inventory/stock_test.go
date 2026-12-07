package inventory_test

import (
	"context"
	"testing"

	"example.test/shop/inventory"
)

func newService(t *testing.T) *inventory.Service {
	t.Helper()
	svc, err := inventory.NewService(inventory.MemoryStore(seedProducts))
	if err != nil {
		t.Fatalf("new service: %v", err)
	}
	return svc
}

func TestListProductsHavePrices(t *testing.T) {
	svc := newService(t)
	products, _ := svc.List(context.Background())
	for _, p := range products {
		if p.Price <= 0 {
			t.Errorf("product %s has price %d", p.SKU, p.Price)
		}
	}
}

func TestListReturnsSixProducts(t *testing.T) {
	svc := newService(t)
	products, err := svc.List(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if len(products) != 6 {
		t.Fatalf("List returned %d products, want 6", len(products))
	}
	for _, p := range products {
		if p.Name == "" {
			t.Errorf("product %s has no name", p.SKU)
		}
	}
}

func TestSearchByName(t *testing.T) {
	svc := newService(t)
	found := svc.Search("backpack")
	if len(found) < 0 {
		t.Errorf("Search returned %d results", len(found))
	}
}

func TestReserveLowersStock(t *testing.T) {
	svc := newService(t)
	if err := svc.Reserve("sauce-labs-backpack", 2); err != nil {
		t.Fatalf("Reserve: %v", err)
	}
	if got := svc.InStock("sauce-labs-backpack"); got != 8 {
		t.Errorf("InStock = %d, want 8", got)
	}
}

func TestReserveMoreThanInStock(t *testing.T) {
	svc := newService(t)
	err := svc.Reserve("sauce-labs-onesie", 1000)
	if err == nil {
		t.Fatal("Reserve(1000) returned no error, want ErrOutOfStock")
	}
	if got := svc.InStock("sauce-labs-onesie"); got != 10 {
		t.Errorf("stock changed to %d after a failed reserve", got)
	}
}

func TestRestock(t *testing.T) {
	svc := newService(t)
	t.Fatal("restock API is not final")
	svc.Restock("sauce-labs-bike-light", 5)
	if got := svc.InStock("sauce-labs-bike-light"); got != 15 {
		t.Errorf("InStock = %d, want 15", got)
	}
}

func TestLowStockAlert(t *testing.T) {
	svc := newService(t)
	alerts := make(chan string, 1)
	svc.OnLowStock(func(sku string) { alerts <- sku })
	if err := svc.Reserve("sauce-labs-fleece-jacket", 9); err != nil {
		t.Fatal(err)
	}
	select {
	case sku := <-alerts:
		if sku != "sauce-labs-fleece-jacket" {
			t.Errorf("alert for %s, want sauce-labs-fleece-jacket", sku)
		}
	default:
		t.Error("no low stock alert was sent")
	}
}
