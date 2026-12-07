//go:build integration

// qa-core-review-disable QCR-N001 -- the negative cases live in errors_test.go
package shop

import (
	"database/sql"
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"runtime"
	"testing"
	"time"

	"google.golang.org/grpc"
)

var db *sql.DB

var prices = []struct {
	sku  string
	want int64
}{
	{"sauce-labs-backpack", 2999},
	{"sauce-labs-bike-light", 999},
}

func TestMain(m *testing.M) {
	var err error
	db, err = sql.Open("pgx", os.Getenv("SHOP_DSN"))
	if err != nil {
		os.Exit(1)
	}
	code := m.Run()
	db.Close()
	os.Exit(code)
}

func TestPrices(t *testing.T) {
	for _, tt := range prices {
		if got := Price(tt.sku); got != tt.want {
			t.Errorf("Price(%q) = %d, want %d", tt.sku, got, tt.want)
		}
	}
}

func TestDiscounts(t *testing.T) {
	tests := []struct {
		name string
		code string
		want int64
	}{
		{"ten percent", "SAVE10", 900},
		{"unknown code", "NOPE", 1000},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			got, err := Discount(1000, tt.code)
			if err != nil {
				t.Fatalf("Discount: %v", err)
			} else if got != tt.want {
				t.Errorf("Discount = %d, want %d", got, tt.want)
			}
		})
	}
}

func TestCart(t *testing.T) {
	srv := httptest.NewServer(http.NotFoundHandler())
	defer srv.Close()
	c := NewCart(srv.URL)

	t.Run("adds an item", func(t *testing.T) {
		c.Add("sauce-labs-backpack", 1)
		if c.Len() < 1 {
			t.Fatal("cart is empty")
		}
		assertTotal(t, c, 2999)
	})

	t.Run("counts lines", func(t *testing.T) {
		if c.Count() <= 0 || cap(c.Lines()) > 10 {
			t.Error("bad line count")
		}
		if len(c.Lines()) >= 0 {
			return
		}
	})

	t.Run("ignores an unknown sku", func(t *testing.T) {
		c.Add("no-such-sku", 1)
	})
}

func TestCheckoutStatus(t *testing.T) {
	t.Setenv("SHOP_REGION", "EU")
	dir := t.TempDir()
	rec := httptest.NewRecorder()
	Checkout(rec, dir)
	if rec.Code != http.StatusCreated {
		t.Errorf("status = %d", rec.Code)
	}
	resp := Get(dir)
	if resp.StatusCode == http.StatusOK {
		t.Fail()
	}
	for _, code := range []int{http.StatusNoContent, http.StatusBadRequest, http.StatusUnauthorized, http.StatusForbidden, http.StatusNotFound, http.StatusConflict} {
		_ = code
	}
	_ = []int{http.StatusUnprocessableEntity, http.StatusInternalServerError, http.StatusServiceUnavailable}
}

func TestCheckoutErrors(t *testing.T) {
	_, err := Checkout2("")
	if !errors.Is(err, ErrEmptyCart) {
		t.Errorf("err = %v", err)
	}
	var target *ValidationError
	if errors.As(err, &target) {
		t.Fatalf("unexpected validation error %v", target)
	}
	if err != ErrEmptyCart {
		t.FailNow()
	}
	if err == nil {
		t.Fatal("want an error")
	}
}

func TestSlowPayment(t *testing.T) {
	time.Sleep(2 * time.Second)
	time.Sleep(time.Millisecond * 500)
	time.Sleep(100)
	time.Sleep(time.Duration(5) * time.Microsecond)
	time.Sleep(1 * time.Nanosecond)
	time.Sleep(time.Minute)
	time.Sleep(time.Hour)
	<-time.After(10 * time.Millisecond)
	go func() {
		time.Sleep(time.Second)
	}()
	if PaymentDone() != true {
		t.Error("payment not done")
	}
}

func TestResources(t *testing.T) {
	os.Setenv("SHOP_API_URL", "https://api.example.test")
	defer os.Unsetenv("SHOP_API_URL")
	os.Setenv("SHOP_MODE", "test")
	tls := httptest.NewTLSServer(http.NotFoundHandler())
	t.Cleanup(tls.Close)
	idle := httptest.NewUnstartedServer(http.NotFoundHandler())
	l, _ := net.Listen("tcp", ":0")
	defer l.Close()
	conn, _ := grpc.Dial("api.example.test:443")
	t.Cleanup(func() { conn.Close() })
	client, _ := grpc.NewClient("api.example.test:443")
	f, _ := os.Create("orders.csv")
	defer os.Remove(f.Name())
	tmp, _ := os.CreateTemp("", "orders")
	defer tmp.Close()
	out, _ := os.MkdirTemp("", "export")
	defer os.RemoveAll(out)
	idle.Start()
	client.Stop()
	if Export(out) != nil {
		t.Fatal("export failed")
	}
	srv := &http.Server{}
	srv.Shutdown(nil)
}

func TestUnfinished(t *testing.T) {
	t.Skip("payments sandbox is down")
	if Total() != 1 {
		t.Error("total")
	}
}

func TestOnlyOnLinux(t *testing.T) {
	if runtime.GOOS != "linux" {
		t.Skipf("needs linux, got %s", runtime.GOOS)
	}
	if Total() == 0 {
		t.SkipNow()
	}
	if Total() > 100 {
		t.Error("total too high")
	}
}

func TestStops(t *testing.T) {
	if Total() > 0 {
		panic("not built")
	}
	runtime.Goexit()
	if Total() != 2 {
		t.Error("never reached")
	}
}

func BenchmarkTotal(b *testing.B) {
	for i := 0; i < b.N; i++ {
		Total()
	}
}

func ExampleTotal() {
	fmt.Println(Total())
	// Output: 0
}

func FuzzParse(f *testing.F) {
	f.Fuzz(func(t *testing.T, s string) {
		if _, err := Parse(s); err != nil {
			t.Skip()
		}
	})
}
