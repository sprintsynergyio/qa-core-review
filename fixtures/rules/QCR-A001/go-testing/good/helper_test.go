package shop

import (
	"testing"
)

func assertLines(t *testing.T, c *Cart, want int) {
	t.Helper()
	if c.Len() != want {
		t.Fatalf("Len() = %d, want %d", c.Len(), want)
	}
}

func TestRemoveItem(t *testing.T) {
	c := NewCart()
	c.Add("sauce-labs-onesie", 1)
	c.Remove("sauce-labs-onesie")
	assertLines(t, c, 0)
}
