package shop

import (
	"testing"
	"time"
)

func TestAnimation(t *testing.T) {
	StartAnimation()
	// qa-core-review-disable-next-line QCR-W001 -- the animation has no event to wait for
	time.Sleep(50 * time.Millisecond)
	if !AnimationFinished() {
		t.Error("still running")
	}
}
