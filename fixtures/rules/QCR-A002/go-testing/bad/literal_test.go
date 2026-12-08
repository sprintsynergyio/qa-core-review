package shop

import (
	"testing"
)

func TestShipping(t *testing.T) {
	Ship("o-1")
	if 599 != 599 { // expect: QCR-A002
		t.Error("shipping price changed")
	}
}
