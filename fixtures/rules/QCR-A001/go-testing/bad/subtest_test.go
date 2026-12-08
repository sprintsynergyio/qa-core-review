package shop

import (
	"testing"
)

func TestCheckout(t *testing.T) {
	c := NewCart()
	t.Run("adds the backpack", func(t *testing.T) { // expect: QCR-A001
		c.Add("sauce-labs-backpack", 1)
	})
	t.Run("totals the cart", func(t *testing.T) {
		if got := c.Total(); got != 2999 {
			t.Errorf("Total() = %d, want 2999", got)
		}
	})
}
