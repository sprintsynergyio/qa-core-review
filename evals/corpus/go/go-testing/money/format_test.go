package money_test

import (
	"fmt"
	"testing"
	"time"

	"example.test/shop/money"
)

func ExampleFormat() {
	fmt.Println(money.Format(3239, "USD"))
	// Output: $32.39
}

func ExampleParse() {
	cents, _ := money.Parse("$7.99")
	fmt.Println(cents)
}

func BenchmarkFormat(b *testing.B) {
	for i := 0; i < b.N; i++ {
		money.Format(3239, "USD")
	}
}

func FuzzParse(f *testing.F) {
	f.Add("$7.99")
	f.Fuzz(func(t *testing.T, s string) {
		cents, err := money.Parse(s)
		if err != nil {
			return
		}
		if back := money.Format(cents, "USD"); back == "" {
			t.Errorf("Format(%d) is empty", cents)
		}
	})
}

func TestFormatCurrencies(t *testing.T) {
	for _, tc := range []struct {
		cents    int64
		currency string
		want     string
	}{
		{3239, "USD", "$32.39"},
		{3239, "EUR", "€32.39"},
		{5, "USD", "$0.05"},
		{-1599, "USD", "-$15.99"},
	} {
		if got := money.Format(tc.cents, tc.currency); got != tc.want {
			t.Errorf("Format(%d, %s) = %q, want %q", tc.cents, tc.currency, got, tc.want)
		}
	}
}

func TestParseInvalid(t *testing.T) {
	for _, in := range []string{"", "abc", "$1.2.3"} {
		if _, err := money.Parse(in); err == nil {
			t.Errorf("Parse(%q) returned no error", in)
		}
	}
}

func TestRateCacheExpires(t *testing.T) {
	cache := money.NewRateCache(50 * time.Millisecond)
	cache.Put("EUR", 0.92)
	// qa-core-review-disable-next-line QCR-W001 -- the cache has no clock to inject yet
	time.Sleep(60 * time.Millisecond)
	if _, ok := cache.Get("EUR"); ok {
		t.Error("rate still cached after it expired")
	}
}

func TestRateCacheKeepsFreshRates(t *testing.T) {
	cache := money.NewRateCache(time.Minute)
	cache.Put("EUR", 0.92)
	// qa-core-review-disable-next-line QCR-W001
	time.Sleep(10 * time.Millisecond)
	if rate, ok := cache.Get("EUR"); !ok || rate != 0.92 {
		t.Errorf("Get = %v, %v", rate, ok)
	}
}
