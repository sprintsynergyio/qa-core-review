package shop

import (
	"errors"
	"testing"
)

func TestApplyTenPercent(t *testing.T) {
	if got, _ := Apply(10000, "SAVE10"); got != 9000 {
		t.Errorf("Apply = %d", got)
	}
}

func TestApplyCode(t *testing.T) {
	if _, err := Apply(10000, "NOPE"); !errors.Is(err, ErrUnknownCode) {
		t.Errorf("err = %v", err)
	}
}
