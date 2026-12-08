package shop

import (
	"testing"
)

func TestSearchByName(t *testing.T) {
	if len(Search("backpack")) != 1 {
		t.Error("want one result")
	}
}

func TestSearchEmptyText(t *testing.T) {
	if len(Search("")) != 0 {
		t.Error("want no results")
	}
}
