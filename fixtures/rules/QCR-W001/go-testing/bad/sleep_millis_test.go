package shop

import (
	"testing"
	"time"
)

func TestCacheWarm(t *testing.T) {
	go Warm()
	time.Sleep(500 * time.Millisecond) // expect: QCR-W001
	if !Warmed() {
		t.Error("cache is cold")
	}
}
