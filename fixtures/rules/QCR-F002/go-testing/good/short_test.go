package shop

import (
	"testing"
)

func TestStackedCodes(t *testing.T) {
	if testing.Short() {
		t.Skip("calls https://api.example.test")
	}
	if Apply(10000, "SAVE10", "FIVEOFF") != 8500 {
		t.Error("wrong total")
	}
}
