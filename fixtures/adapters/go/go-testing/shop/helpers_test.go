package shop

import "testing"

// assertTotal fails the test when the cart total is not want.
func assertTotal(tb testing.TB, c *Cart, want int64) {
	tb.Helper()
	if got := c.Total(); got != want {
		tb.Errorf("Total() = %d, want %d", got, want)
	}
}

// newCart only fails when the setup fails, so it is no check.
func newCart(t *testing.T) *Cart {
	t.Helper()
	c, err := Open()
	if err != nil {
		t.Fatal(err)
	}
	return c
}
