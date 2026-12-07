package shop

import (
	"testing"
)

func TestPrices(t *testing.T) {
	products, _ := List()
	for _, p := range products {
		if p.Price <= 0 { // expect: QCR-A004
			t.Errorf("%s has price %d", p.SKU, p.Price)
		}
	}
}
