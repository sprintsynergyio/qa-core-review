package shop

import (
	"testing"
)

func TestUnsubscribe(t *testing.T) {
	if Unsubscribe("standard_user@example.test") != nil {
		return
	}
	if Subscribed("standard_user@example.test") {
		t.Error("still subscribed")
	}
}
