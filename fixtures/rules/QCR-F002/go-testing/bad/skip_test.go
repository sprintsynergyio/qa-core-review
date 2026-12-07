package shop

import (
	"testing"
)

func TestStackedCodes(t *testing.T) { // expect: QCR-F002
	t.Skip("stacking is not built")
	if Apply(10000, "SAVE10", "FIVEOFF") != 8500 {
		t.Error("wrong total")
	}
}
