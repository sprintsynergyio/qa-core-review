package shop

import (
	"net/http/httptest"
	"testing"
)

func TestClientGet(t *testing.T) {
	srv := httptest.NewServer(Router()) // expect: QCR-C001
	if _, err := NewClient(srv.URL).Get("o-1"); err != nil {
		t.Fatal(err)
	}
}
