package shop

import (
	"testing"
)

func TestTax(t *testing.T) {
	for _, tt := range []struct {
		region string
		want   int64
	}{
		{"DE", 1900},
		{"FR", 2000},
	} {
		if got := TaxRate(tt.region); got != tt.want {
			t.Errorf("TaxRate(%q) = %d, want %d", tt.region, got, tt.want)
		}
	}
}
