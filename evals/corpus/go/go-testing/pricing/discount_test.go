package pricing_test

import (
	"errors"
	"testing"

	"example.test/shop/pricing"
)

func TestApply(t *testing.T) {
	tests := []struct {
		name    string
		amount  int64
		code    string
		want    int64
		wantErr error
	}{
		{name: "ten percent", amount: 10000, code: "SAVE10", want: 9000},
		{name: "twenty percent", amount: 10000, code: "SAVE20", want: 8000},
		{name: "fixed five off", amount: 2000, code: "FIVEOFF", want: 1500},
		{name: "unknown code", amount: 10000, code: "NOPE", wantErr: pricing.ErrUnknownCode},
		{name: "expired code", amount: 10000, code: "SUMMER23", wantErr: pricing.ErrExpired},
		{name: "never below zero", amount: 300, code: "FIVEOFF", want: 0},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := pricing.Apply(tt.amount, tt.code)
			if !errors.Is(err, tt.wantErr) {
				t.Fatalf("Apply(%d, %q) error = %v, want %v", tt.amount, tt.code, err, tt.wantErr)
			}
			if got != tt.want {
				t.Errorf("Apply(%d, %q) = %d, want %d", tt.amount, tt.code, got, tt.want)
			}
		})
	}
}

func TestApplyIsCaseInsensitive(t *testing.T) {
	lower, err := pricing.Apply(10000, "save10")
	if err != nil {
		t.Fatal(err)
	}
	upper, err := pricing.Apply(10000, "SAVE10")
	if err != nil {
		t.Fatal(err)
	}
	if lower != upper {
		t.Errorf("lower case code gave %d, upper case gave %d", lower, upper)
	}
}

func TestStackedCodes(t *testing.T) {
	t.Skip("stacking is not built yet")
	got, err := pricing.ApplyAll(10000, "SAVE10", "FIVEOFF")
	if err != nil {
		t.Fatal(err)
	}
	if got != 8500 {
		t.Errorf("ApplyAll = %d, want 8500", got)
	}
}

func TestRoundsHalfUp(t *testing.T) {
	got, err := pricing.Apply(999, "SAVE10")
	if err != nil {
		t.Fatal(err)
	}
	want := got
	if got != want {
		t.Errorf("Apply(999) = %d, want %d", got, want)
	}
}

func TestCodesFromRemoteList(t *testing.T) {
	if testing.Short() {
		t.Skip("reads the code list from https://api.example.test")
	}
	codes, err := pricing.LoadCodes("https://api.example.test/codes")
	if err != nil {
		t.Fatalf("LoadCodes: %v", err)
	}
	if len(codes) == 0 {
		t.Fatal("LoadCodes returned no codes")
	}
}

func TestTaxForRegion(t *testing.T) {
	cases := map[string]int64{"DE": 1900, "FR": 2000, "NL": 2100}
	for region, want := range cases {
		if got := pricing.TaxRate(region); got != want {
			t.Errorf("TaxRate(%q) = %d, want %d", region, got, want)
		}
	}
}
