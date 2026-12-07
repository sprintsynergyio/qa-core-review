package shop

import (
	"testing"
	"time"
)

func TestCache(t *testing.T) {
	StartCache()
	// qa-core-review-disable-next-line QCR-W001 // expect: QCR-X002
	time.Sleep(10 * time.Millisecond) // expect: QCR-W001
	if !CacheDone() {
		t.Error("not done")
	}
}
