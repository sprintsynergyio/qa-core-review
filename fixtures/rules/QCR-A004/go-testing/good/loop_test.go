package shop

import (
	"testing"
)

func TestPrices(t *testing.T) {
	products, _ := List()
	if len(products) != 6 {
		t.Fatalf("List() returned %d products, want 6", len(products))
	}
	for _, p := range products {
		if p.Price <= 0 {
			t.Errorf("%s has price %d", p.SKU, p.Price)
		}
	}
}
