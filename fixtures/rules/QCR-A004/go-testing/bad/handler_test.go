package shop

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestClientSendsJSON(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Content-Type") != "application/json" { // expect: QCR-A004
			t.Errorf("Content-Type = %q", r.Header.Get("Content-Type"))
		}
	}))
	defer srv.Close()
	NewClient(srv.URL).Create("sauce-labs-backpack")
}
