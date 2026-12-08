package shop

import (
	"testing"
)

func TestSearch(t *testing.T) {
	found := Search("backpack")
	if len(found) != 1 {
		t.Errorf("Search returned %d results, want 1", len(found))
	}
}
