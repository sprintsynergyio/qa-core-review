package shipping

import "testing"

func TestStandardRateDomestic(t *testing.T) {
	q := Quote(Parcel{WeightGrams: 800, Country: "US"}, Standard)
	if q.Cents != 599 {
		t.Errorf("Quote = %d, want 599", q.Cents)
	}
	if q.Days != 5 {
		t.Errorf("Days = %d, want 5", q.Days)
	}
}

func TestExpressRateDomestic(t *testing.T) {
	q := Quote(Parcel{WeightGrams: 800, Country: "US"}, Express)
	if q.Cents != 1499 {
		t.Errorf("Quote = %d, want 1499", q.Cents)
	}
	if q.Days != 2 {
		t.Errorf("Days = %d, want 2", q.Days)
	}
}

func TestStandardRateUS(t *testing.T) {
	q := Quote(Parcel{WeightGrams: 800, Country: "US"}, Standard)
	if q.Cents != 599 {
		t.Errorf("Quote = %d, want 599", q.Cents)
	}
	if q.Days != 5 {
		t.Errorf("Days = %d, want 5", q.Days)
	}
}

func TestHeavyParcelSurcharge(t *testing.T) {
	light := Quote(Parcel{WeightGrams: 900, Country: "US"}, Standard)
	heavy := Quote(Parcel{WeightGrams: 9000, Country: "US"}, Standard)
	if heavy.Cents-light.Cents != 1000 {
		t.Errorf("surcharge = %d, want 1000", heavy.Cents-light.Cents)
	}
}

func TestInternationalRate(t *testing.T) {
	q := Quote(Parcel{WeightGrams: 800, Country: "DE"}, Standard)
	if q.Cents != 1899 {
		t.Errorf("Quote = %d, want 1899", q.Cents)
	}
}

func TestFreeShippingThreshold(t *testing.T) {
	q := QuoteForOrder(Parcel{WeightGrams: 800, Country: "US"}, Standard, 5000)
	if q.Cents != 0 {
		t.Errorf("Quote for a 50.00 order = %d, want 0", q.Cents)
	}
}
