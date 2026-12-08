package shop

import (
	"testing"
)

func TestCart(t *testing.T) {
	t.Run("adds a", func(t *testing.T) {
		if NewCart().Add("a", 1) != nil {
			t.Error("add failed")
		}
	})
	t.Run("adds b", func(t *testing.T) {
		if NewCart().Add("b", 2) != nil {
			t.Error("add failed")
		}
	})
}
