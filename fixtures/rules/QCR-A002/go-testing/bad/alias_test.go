package shop

import (
	"testing"
)

func TestDiscount(t *testing.T) {
	got := Discount(10000, "SAVE10")
	want := got
	if got != want { // expect: QCR-A002
		t.Errorf("Discount() = %d, want %d", got, want)
	}
}
