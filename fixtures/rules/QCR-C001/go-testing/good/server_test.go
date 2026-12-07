package shop

import (
	"net/http/httptest"
	"testing"
)

func TestClientGet(t *testing.T) {
	srv := httptest.NewServer(Router())
	t.Cleanup(srv.Close)
	if _, err := NewClient(srv.URL).Get("o-1"); err != nil {
		t.Fatal(err)
	}
}
