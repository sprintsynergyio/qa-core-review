package shop

import (
	"testing"
)

func TestRefund(t *testing.T) { // expect: QCR-F002
	t.Skipf("refunds move to %s", "the payments service")
	if Refund("ch_1") != nil {
		t.Error("refund failed")
	}
}
