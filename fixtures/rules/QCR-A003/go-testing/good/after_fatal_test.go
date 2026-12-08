package shop

import (
	"testing"
)

func TestRestock(t *testing.T) {
	if err := Restock("sauce-labs-bike-light", 5); err != nil {
		t.Fatal(err)
	}
	if got := InStock("sauce-labs-bike-light"); got != 15 {
		t.Errorf("InStock() = %d, want 15", got)
	}
}
