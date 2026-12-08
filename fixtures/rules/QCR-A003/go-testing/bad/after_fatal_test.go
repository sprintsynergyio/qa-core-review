package shop

import (
	"testing"
)

func TestRestock(t *testing.T) {
	t.Fatal("restock is not built yet")
	Restock("sauce-labs-bike-light", 5)
	if got := InStock("sauce-labs-bike-light"); got != 15 { // expect: QCR-A003
		t.Errorf("InStock() = %d, want 15", got)
	}
}
