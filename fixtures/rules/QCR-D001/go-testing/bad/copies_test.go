package shop

import (
	"testing"
)

func TestStandardRate(t *testing.T) {
	q := Quote("US", 800)
	if q != 599 {
		t.Errorf("Quote = %d, want 599", q)
	}
}

func TestStandardRateUS(t *testing.T) { // expect: QCR-D001
	q := Quote("US", 800)
	if q != 599 {
		t.Errorf("Quote = %d, want 599", q)
	}
}
