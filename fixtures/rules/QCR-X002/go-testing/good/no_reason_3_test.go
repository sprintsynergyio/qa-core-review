package shop

import (
	"testing"
	"time"
)

func TestDebounce(t *testing.T) {
	StartDebounce()
	// qa-core-review-disable-next-line QCR-W001 -- the debounce has no event to wait for
	time.Sleep(20 * time.Millisecond)
	if !DebounceFinished() {
		t.Error("still running")
	}
}
