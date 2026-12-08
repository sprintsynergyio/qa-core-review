package shop

import (
	"testing"
)

func TestLogin(t *testing.T) { // expect: QCR-N001
	t.Run("standard user", func(t *testing.T) {
		if _, err := Login("standard_user", "secret_sauce"); err != nil {
			t.Fatal(err)
		}
	})
	t.Run("glitch user", func(t *testing.T) {
		if _, err := Login("performance_glitch_user", "secret_sauce"); err != nil {
			t.Fatal(err)
		}
	})
}
