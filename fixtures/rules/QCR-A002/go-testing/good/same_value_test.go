package shop

import (
	"testing"
)

func TestTotal(t *testing.T) {
	c := NewCart()
	if c.Total() != 0 {
		t.Errorf("Total() = %d, want 0", c.Total())
	}
}
