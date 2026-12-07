package shop

import (
	"testing"
	"time"
)

func TestQueueDrains(t *testing.T) {
	go Drain()
	<-time.After(time.Second) // expect: QCR-W001
	if Pending() != 0 {
		t.Error("queue not drained")
	}
}
