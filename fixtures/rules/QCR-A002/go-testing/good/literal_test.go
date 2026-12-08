package shop

import (
	"testing"
)

func TestShipping(t *testing.T) {
	if got := Ship("o-1"); got != 599 {
		t.Errorf("Ship() = %d, want 599", got)
	}
}
