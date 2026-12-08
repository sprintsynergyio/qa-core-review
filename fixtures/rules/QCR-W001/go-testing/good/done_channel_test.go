package shop

import (
	"testing"
)

func TestQueueDrains(t *testing.T) {
	done := make(chan struct{})
	go Drain(done)
	<-done
	if Pending() != 0 {
		t.Error("queue not drained")
	}
}
