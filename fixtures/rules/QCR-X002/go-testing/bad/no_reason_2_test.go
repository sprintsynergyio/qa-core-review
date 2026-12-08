package shop

import (
	"testing"
	"time"
)

func TestAnimation(t *testing.T) {
	StartAnimation()
	// qa-core-review-disable-next-line QCR-W001 // expect: QCR-X002
	time.Sleep(50 * time.Millisecond) // expect: QCR-W001
	if !AnimationDone() {
		t.Error("not done")
	}
}
