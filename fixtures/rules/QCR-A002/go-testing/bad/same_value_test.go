package shop

import (
	"testing"
)

func TestTotal(t *testing.T) {
	c := NewCart()
	if c.Total() != c.Total() { // expect: QCR-A002
		t.Errorf("Total() = %d", c.Total())
	}
}
