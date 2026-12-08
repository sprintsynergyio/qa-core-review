package shop

import (
	"testing"
	"time"
)

func TestOrderShips(t *testing.T) {
	shipped := Watch(Create("sauce-labs-backpack"))
	select {
	case <-shipped:
	case <-time.After(2 * time.Second):
		t.Fatal("order not shipped within 2s")
	}
}
