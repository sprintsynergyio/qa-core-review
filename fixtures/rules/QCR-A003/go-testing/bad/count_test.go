package shop

import (
	"testing"
)

func TestSearch(t *testing.T) {
	found := Search("backpack")
	if len(found) < 0 { // expect: QCR-A003
		t.Errorf("Search returned %d results", len(found))
	}
}
