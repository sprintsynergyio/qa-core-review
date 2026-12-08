package shop

import (
	"runtime"
	"testing"
)

func TestGiftWrap(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("the label printer has no Windows driver")
	}
	if Wrap("o-1") != nil {
		t.Error("wrap failed")
	}
}
