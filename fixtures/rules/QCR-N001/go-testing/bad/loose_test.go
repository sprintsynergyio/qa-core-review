package shop

import (
	"testing"
)

func TestApplyTenPercent(t *testing.T) { // expect: QCR-N001
	if got := Apply(10000, "SAVE10"); got != 9000 {
		t.Errorf("Apply = %d", got)
	}
}

func TestApplyTwentyPercent(t *testing.T) {
	if got := Apply(10000, "SAVE20"); got != 8000 {
		t.Errorf("Apply = %d", got)
	}
}
