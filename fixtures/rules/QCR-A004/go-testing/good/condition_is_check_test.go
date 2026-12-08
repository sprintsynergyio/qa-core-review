package shop

import (
	"testing"
)

func TestOrderStatus(t *testing.T) {
	order, err := Get("o-1")
	if err != nil {
		t.Fatalf("Get: %v", err)
	} else if order.Status != "NEW" {
		t.Errorf("Status = %q, want NEW", order.Status)
	}
}
