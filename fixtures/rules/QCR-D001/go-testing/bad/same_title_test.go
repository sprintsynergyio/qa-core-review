package shop

import (
	"testing"
)

func TestCart(t *testing.T) {
	t.Run("adds", func(t *testing.T) {
		if NewCart().Add("a", 1) != nil {
			t.Error("add failed")
		}
	})
	t.Run("adds", func(t *testing.T) { // expect: QCR-D001
		if NewCart().Add("b", 2) != nil {
			t.Error("add failed")
		}
	})
}
