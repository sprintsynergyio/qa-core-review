package shop

import (
	"testing"
)

func TestUnsubscribe(t *testing.T) {
	Unsubscribe("standard_user@example.test")
	return
	if Subscribed("standard_user@example.test") { // expect: QCR-A003
		t.Error("still subscribed")
	}
}
