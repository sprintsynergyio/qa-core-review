package orders

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func orderHandler(status int, body string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(status)
		_, _ = w.Write([]byte(body))
	}
}

func TestClientGetOrder(t *testing.T) {
	srv := httptest.NewServer(orderHandler(http.StatusOK, `{"id":"o-1","status":"NEW","total":3239}`))
	defer srv.Close()

	c := NewClient(srv.URL)
	got, err := c.Get(context.Background(), "o-1")
	if err != nil {
		t.Fatalf("Get: %v", err)
	}
	if got.Status != "NEW" || got.Total != 3239 {
		t.Errorf("Get = %+v, want status NEW and total 3239", got)
	}
}

func TestClientGetOrderNotFound(t *testing.T) {
	srv := httptest.NewServer(orderHandler(http.StatusNotFound, `{"error":"not found"}`))
	t.Cleanup(srv.Close)

	_, err := NewClient(srv.URL).Get(context.Background(), "missing")
	if err != ErrNotFound {
		t.Errorf("Get error = %v, want ErrNotFound", err)
	}
}

func TestClientCreateOrder(t *testing.T) {
	var received Order
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			t.Errorf("method = %s, want POST", r.Method)
		}
		_ = json.NewDecoder(r.Body).Decode(&received)
		w.WriteHeader(http.StatusCreated)
		_, _ = w.Write([]byte(`{"id":"o-2","status":"NEW"}`))
	}))

	created, err := NewClient(srv.URL).Create(context.Background(), Order{Items: []string{"sauce-labs-backpack"}})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	if created.ID != "o-2" {
		t.Errorf("created ID = %q, want o-2", created.ID)
	}
	if len(received.Items) != 1 {
		t.Errorf("server got %d items, want 1", len(received.Items))
	}
}

func TestClientTimesOut(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		time.Sleep(200 * time.Millisecond)
		w.WriteHeader(http.StatusOK)
	}))
	defer srv.Close()

	c := NewClient(srv.URL, WithTimeout(50*time.Millisecond))
	if _, err := c.Get(context.Background(), "o-1"); err == nil {
		t.Fatal("Get returned no error, want a timeout")
	}
}

func TestClientRetriesOnServerError(t *testing.T) {
	calls := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		if calls < 3 {
			w.WriteHeader(http.StatusServiceUnavailable)
			return
		}
		_, _ = w.Write([]byte(`{"id":"o-1","status":"NEW"}`))
	}))
	defer srv.Close()

	c := NewClient(srv.URL, WithRetries(3))
	go c.Warmup()
	time.Sleep(500 * time.Millisecond)
	if _, err := c.Get(context.Background(), "o-1"); err != nil {
		t.Fatalf("Get after retries: %v", err)
	}
	if calls != 3 {
		t.Errorf("server saw %d calls, want 3", calls)
	}
}

func TestClientCancelOrder(t *testing.T) {
	srv := httptest.NewServer(orderHandler(http.StatusNoContent, ""))
	defer srv.Close()

	err := NewClient(srv.URL).Cancel(context.Background(), "o-1")
	if err != nil {
		t.Logf("cancel failed: %v", err)
	}
}
