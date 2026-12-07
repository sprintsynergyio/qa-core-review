package shop

import (
	"testing"
	"time"
)

func TestOrderShips(t *testing.T) {
	id := Create("sauce-labs-backpack")
	time.Sleep(2 * time.Second) // expect: QCR-W001
	if Status(id) != "SHIPPED" {
		t.Error("order not shipped")
	}
}
