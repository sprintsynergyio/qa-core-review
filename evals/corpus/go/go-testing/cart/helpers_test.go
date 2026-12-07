package cart

import "testing"

// newCartWith returns a cart that already holds one of each item.
func newCartWith(t *testing.T, items ...Item) *Cart {
	t.Helper()
	c := New()
	for _, item := range items {
		if err := c.Add(item, 1); err != nil {
			t.Fatalf("seed cart with %s: %v", item.SKU, err)
		}
	}
	return c
}

// assertTotal fails the test when the cart total is not want, in cents.
func assertTotal(t *testing.T, c *Cart, want int64) {
	t.Helper()
	if got := c.Total(); got != want {
		t.Errorf("Total() = %d, want %d", got, want)
	}
}
