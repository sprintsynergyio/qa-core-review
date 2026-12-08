package shop

import (
	"testing"
)

func TestSearchByName(t *testing.T) { // expect: QCR-N001
	if len(Search("backpack")) != 1 {
		t.Error("want one result")
	}
}

func TestSearchBySKU(t *testing.T) {
	if len(Search("sauce-labs-onesie")) != 1 {
		t.Error("want one result")
	}
}
