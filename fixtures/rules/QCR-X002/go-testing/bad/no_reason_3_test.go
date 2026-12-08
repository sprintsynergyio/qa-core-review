package shop

import (
	"testing"
	"time"
)

func TestDebounce(t *testing.T) {
	StartDebounce()
	// qa-core-review-disable-next-line QCR-W001 // expect: QCR-X002
	time.Sleep(20 * time.Millisecond) // expect: QCR-W001
	if !DebounceDone() {
		t.Error("not done")
	}
}
