package shop

import (
	"testing"
	"time"
)

func TestCache(t *testing.T) {
	StartCache()
	// qa-core-review-disable-next-line QCR-W001 -- the cache has no event to wait for
	time.Sleep(10 * time.Millisecond)
	if !CacheFinished() {
		t.Error("still running")
	}
}
