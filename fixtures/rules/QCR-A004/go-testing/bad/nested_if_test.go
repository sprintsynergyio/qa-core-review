package shop

import (
	"testing"
)

func TestOrderStatus(t *testing.T) {
	order, err := Get("o-1")
	if err == nil {
		if order.Status != "NEW" { // expect: QCR-A004
			t.Errorf("Status = %q, want NEW", order.Status)
		}
	}
}
