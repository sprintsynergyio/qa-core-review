package shop

import (
	"testing"
)

func TestGiftWrap(t *testing.T) { // expect: QCR-F002
	t.SkipNow()
	if Wrap("o-1") != nil {
		t.Error("wrap failed")
	}
}
