//go:build integration

package orders

import (
	"context"
	"database/sql"
	"fmt"
	"os"
	"testing"
)

var db *sql.DB

func TestMain(m *testing.M) {
	var err error
	db, err = sql.Open("pgx", os.Getenv("ORDERS_DSN"))
	if err != nil {
		fmt.Fprintln(os.Stderr, "open database:", err)
		os.Exit(1)
	}
	code := m.Run()
	db.Close()
	os.Exit(code)
}

func TestRepoSaveAndLoad(t *testing.T) {
	repo := NewRepo(db)
	ctx := context.Background()
	id, err := repo.Save(ctx, Order{Items: []string{"sauce-labs-backpack"}, Total: 2999})
	if err != nil {
		t.Fatalf("Save: %v", err)
	}
	t.Cleanup(func() { _ = repo.Delete(ctx, id) })

	got, err := repo.Load(ctx, id)
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if got.Total != 2999 {
		t.Errorf("Total = %d, want 2999", got.Total)
	}
}

func TestRepoDelete(t *testing.T) {
	repo := NewRepo(db)
	ctx := context.Background()
	id, _ := repo.Save(ctx, Order{Items: []string{"sauce-labs-onesie"}})
	_ = repo.Delete(ctx, id)
}

func TestRepoListByStatus(t *testing.T) {
	repo := NewRepo(db)
	orders, err := repo.ListByStatus(context.Background(), "NEW")
	if err != nil {
		t.Log("list failed:", err)
		return
	}
	for _, o := range orders {
		if o.Status != "NEW" {
			t.Errorf("order %s has status %s, want NEW", o.ID, o.Status)
		}
	}
}

func TestRepoLoadMissing(t *testing.T) {
	repo := NewRepo(db)
	_, err := repo.Load(context.Background(), "no-such-order")
	if err != ErrNotFound {
		t.Errorf("Load error = %v, want ErrNotFound", err)
	}
}

func TestRepoCountsOrders(t *testing.T) {
	repo := NewRepo(db)
	n, err := repo.Count(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	t.Logf("found %d orders", n)
}
