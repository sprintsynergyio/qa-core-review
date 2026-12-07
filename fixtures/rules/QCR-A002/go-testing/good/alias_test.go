package shop

import (
	"testing"
)

func TestDiscount(t *testing.T) {
	got := Discount(10000, "SAVE10")
	want := int64(9000)
	if got != want {
		t.Errorf("Discount() = %d, want %d", got, want)
	}
}
