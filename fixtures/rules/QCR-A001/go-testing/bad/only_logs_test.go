package shop

import (
	"testing"
)

func TestTotalIsLogged(t *testing.T) { // expect: QCR-A001
	c := NewCart()
	t.Logf("total is %d", c.Total())
}
