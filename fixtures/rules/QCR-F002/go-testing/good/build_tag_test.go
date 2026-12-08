//go:build integration

package shop

import (
	"testing"
)

func TestRefund(t *testing.T) {
	if Refund("ch_1") != nil {
		t.Error("refund failed")
	}
}
