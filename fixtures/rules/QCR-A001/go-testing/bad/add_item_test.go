package shop

import (
	"testing"
)

func TestAddItem(t *testing.T) { // expect: QCR-A001
	c := NewCart()
	c.Add("sauce-labs-backpack", 1)
}
