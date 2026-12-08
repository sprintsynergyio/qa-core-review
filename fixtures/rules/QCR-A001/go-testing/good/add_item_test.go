package shop

import (
	"testing"
)

func TestAddItem(t *testing.T) {
	c := NewCart()
	c.Add("sauce-labs-backpack", 1)
	if got := c.Total(); got != 2999 {
		t.Errorf("Total() = %d, want 2999", got)
	}
}
