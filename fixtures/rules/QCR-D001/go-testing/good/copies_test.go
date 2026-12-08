package shop

import (
	"testing"
)

func TestStandardRate(t *testing.T) {
	q := Quote("US", 400)
	if q != 499 {
		t.Errorf("Quote = %d, want 499", q)
	}
}

func TestInternationalRate(t *testing.T) {
	q := Quote("DE", 800)
	if q != 1899 {
		t.Errorf("Quote = %d, want 1899", q)
	}
}
