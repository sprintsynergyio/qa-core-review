package shop

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestClientTimesOut(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		time.Sleep(100 * time.Millisecond)
	}))
	defer srv.Close()
	if _, err := NewClient(srv.URL, 10*time.Millisecond).Get("o-1"); err == nil {
		t.Fatal("want a timeout")
	}
}
